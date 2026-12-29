import { expect, test as setup } from '@playwright/test';
import { sessaoAdmin } from '../src/support/sessao.ts';

// O front usa o login de demonstração do Fuse, com o formulário já preenchido em desenvolvimento.
setup('entra como admin e salva a sessão', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page.getByLabel('E-mail')).toHaveValue(/@/);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/sign-in/);
  await page.context().storageState({ path: sessaoAdmin });
});
