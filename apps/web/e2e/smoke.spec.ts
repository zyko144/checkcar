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
