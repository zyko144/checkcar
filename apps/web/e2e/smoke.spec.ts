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

test('navigation du dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: /Bonjour/ })).toBeVisible();
  await page.goto('/vehicles');
  await expect(page.getByRole('heading', { name: 'Mes véhicules' })).toBeVisible();
});

test('espace pro et 404', async ({ page }) => {
  await page.goto('/pro/fleet');
  await expect(page.getByRole('heading', { name: 'Parc automobile' })).toBeVisible();
  const res = await page.goto('/route-inexistante');
  expect(res?.status()).toBe(404);
  await expect(page.getByText('Page introuvable')).toBeVisible();
});
