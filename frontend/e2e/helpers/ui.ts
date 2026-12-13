import type { Page } from "@playwright/test";
import { testTotp, totpFor } from "./db";

// Dispensa o banner de cookies (aparece ~800ms após a carga). Idempotente:
// se já foi aceito no contexto, o botão não existe e a chamada é ignorada.
export async function acceptCookies(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: /Aceitar todos/ })
    .click({ timeout: 5000 })
    .catch(() => {});
}

// Login em 2 passos (e-mail → senha). O 1º passo resolve a marca da org e só
// então revela o campo de senha: `#password` NÃO existe antes de "Continuar".
// Não navega nem espera URL — o teste decide o que asserir (dashboard vs erro).
// `page.fill("#password")` já auto-aguarda o passo da senha renderizar.
export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.fill("#email", email);
  await page.click("button[type=submit]"); // Continuar
  await page.fill("#password", password);
  await page.click("button[type=submit]"); // Entrar

  // Após "Entrar" há três desfechos possíveis: (a) aparece o passo do MFA
  // (papéis de gestão têm MFA obrigatório), (b) navega para fora do /login
  // (sucesso sem MFA), ou (c) mostra erro de credencial. Corremos os três para
  // não depender de um timeout fixo em nenhum caminho (a 1ª chamada de auth
  // pode ser lenta no servidor frio).
  const totp = page.locator("#totp");
  await Promise.race([
    totp.waitFor({ state: "visible", timeout: 20000 }).catch(() => {}),
    page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 20000 }).catch(() => {}),
    page.getByText(/inválid|incorret|muitas tentativas/i).first().waitFor({ timeout: 20000 }).catch(() => {}),
  ]);
  if (await totp.isVisible().catch(() => false)) {
    await totp.fill(await testTotp());
    await page.click("button[type=submit]"); // Verificar
  }
}

// Conclui o enrolamento OBRIGATÓRIO de MFA na tela /seguranca/mfa (para onde o
// gate manda papéis de gestão sem MFA — ex.: logo após o onboarding). Lê o secret
// exibido, calcula o TOTP, ativa, guarda os códigos de recuperação e segue até o
// dashboard. Use quando um fluxo cria um admin novo (sem MFA semeado).
export async function completeMfaEnrollment(page: Page): Promise<void> {
  await page.waitForURL("**/seguranca/mfa");
  await page.getByRole("button", { name: /^Começar$/ }).click();
  await page.waitForSelector("#codigo");
  const secret = (await page.locator("code").first().innerText()).trim();
  await page.fill("#codigo", await totpFor(secret));
  await page.getByRole("button", { name: /Ativar e continuar/ }).click();
  // Passo dos códigos de recuperação → confirmar que guardou → concluir.
  await page.getByText(/Guarde estes códigos/i).waitFor();
  await page.locator('input[type="checkbox"]').first().check();
  await page.getByRole("button", { name: /Concluir e acessar/ }).click();
  await page.waitForURL("**/dashboard");
}
