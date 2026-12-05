import { expect, test } from '@playwright/test';

test('landing → connexion', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Se connecter' }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

test('validation du formulaire de connexion', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('E-mail requis')).toBeVisible();
});

test('espace connecté protégé : redirection vers la connexion (Supabase non configuré)', async ({
  page,
}) => {
  for (const path of [
    '/dashboard',
    '/vehicles',
    '/analyze',
    '/vehicles/00000000-0000-0000-0000-000000000000',
    '/pro/team',
    '/settings',
    '/admin',
    '/admin/users',
    '/support',
    '/notifications',
    '/pro/fleet',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?reason=not_configured/);
  }
  await expect(page.getByText('Mode non configuré')).toBeVisible();
});

test('connexion sans configuration : message clair, aucune fausse session', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('a@b.fr');
  await page.getByLabel('Mot de passe').fill('motdepasse1');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(
    page.getByText('Le service d’authentification n’est pas encore configuré.'),
  ).toBeVisible();
});

test('mot de passe oublié et invitation accessibles sans compte', async ({ page }) => {
  await page.goto('/forgot-password');
  await expect(page.getByRole('heading', { name: 'Mot de passe oublié' })).toBeVisible();
  await page.goto('/invite/abc');
  await expect(page.getByRole('heading', { name: /Invitation/ })).toBeVisible();
});

test('page 404', async ({ page }) => {
  const res = await page.goto('/route-inexistante');
  expect(res?.status()).toBe(404);
  await expect(page.getByText('Page introuvable')).toBeVisible();
});

// Accessibilité de base et petits écrans sur les pages publiques essentielles.
for (const path of [
  '/',
  '/login',
  '/signup',
  '/pricing',
  '/forgot-password',
  '/legal/confidentialite',
  '/guides',
]) {
  test(`a11y de base + pas de débordement : ${path}`, async ({ page }) => {
    await page.goto(path);
    const r = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      h1: document.querySelectorAll('h1').length,
      imgNoAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
      unlabeled: [
        ...document.querySelectorAll('input:not([type=hidden]), select, textarea'),
      ].filter(
        (el) =>
          !(el as HTMLInputElement).labels?.length &&
          !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby'),
      ).length,
      buttonsNoName: [...document.querySelectorAll('button, a[href]')].filter(
        (b) =>
          !(b.textContent ?? '').trim() &&
          !b.getAttribute('aria-label') &&
          !b.querySelector('img[alt]:not([alt=""])'),
      ).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }));
    expect(r.lang).toBe('fr');
    expect(r.h1).toBeGreaterThanOrEqual(1);
    expect(r.imgNoAlt).toBe(0);
    expect(r.unlabeled).toBe(0);
    expect(r.buttonsNoName).toBe(0);
    expect(r.overflow).toBeLessThanOrEqual(1);
  });
}

test('navigation clavier : le formulaire de connexion est atteignable à la tabulation', async ({
  page,
}) => {
  await page.goto('/login');
  const seen = new Set<string>();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    seen.add(
      await page.evaluate(
        () =>
          document.activeElement?.getAttribute('name') ??
          document.activeElement?.textContent?.trim() ??
          '',
      ),
    );
  }
  expect([...seen].some((v) => /email/i.test(v))).toBe(true);
  expect([...seen].some((v) => /password/i.test(v))).toBe(true);
});

test('page de partage invalide : erreur propre, aucune donnée', async ({ page }) => {
  const res = await page.goto('/s/jeton-invalide');
  expect(res?.status()).toBeLessThan(500);
  await expect(page.locator('body')).not.toContainText('undefined');
});

test('CSP : aucune violation sur les pages publiques', async ({ page }) => {
  const violations: string[] = [];
  page.on(
    'console',
    (m) => /Content Security Policy|Refused to/i.test(m.text()) && violations.push(m.text()),
  );
  for (const path of ['/', '/login', '/signup', '/pricing', '/legal/cgu'])
    await page.goto(path, { waitUntil: 'networkidle' });
  expect(violations).toEqual([]);
});
