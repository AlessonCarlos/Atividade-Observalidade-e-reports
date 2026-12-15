import { test, expect } from '@playwright/test';

// Correções: sem URL absoluta (usa baseURL do config), sem waitForTimeout
// (a espera fixa ficava DEPOIS do último assert e só deixava o teste mais lento)
// e validação do conteúdo da página, não apenas da URL.
test('login validado com sucesso', async ({ page }) => {
  await page.goto('/');
  await page.getByPlaceholder('Username').fill('standard_user');
  await page.getByPlaceholder('Password').fill('secret_sauce');
  await page.getByRole('button', { name: 'Login' }).click();

  await expect(page).toHaveURL('/inventory.html');
  await expect(page.locator('[data-test="title"]')).toHaveText('Products');
});
