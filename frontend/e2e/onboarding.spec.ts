import { test, expect } from "@playwright/test";
import { uniqueOrgName, uniqueEmail, TEST_PASSWORD, deleteOrgByName, disconnect } from "./helpers/db";
import { acceptCookies, completeMfaEnrollment } from "./helpers/ui";

const orgNome = uniqueOrgName();
const adminEmail = uniqueEmail("admin");

test.afterAll(async () => {
  await deleteOrgByName(orgNome);
  await disconnect();
});

// Jornada completa: registro -> auto-login -> wizard de onboarding -> dashboard.
// O passo 3 (Plano) passou a ser gated pelo Stripe (feature de teste de 10 dias
// com cartão): não há mais botão de "período de experiência" sem cartão — as
// opções são "Contratar agora" e "Testar grátis por 10 dias", ambas via Stripe
// Checkout. Após o checkout, o retorno `?checkout=success` reentra no wizard no
// passo 4. Aqui validamos:
//   1. o wiring do botão de teste (dispara /api/stripe/checkout com context=trial);
//   2. a regressão do passo 4 (terminologia EM BRANCO deve ser aceita; antes dava
//      400 e travava a conclusão), simulando o retorno do checkout com sucesso.
test("registro + onboarding com terminologia em branco conclui no dashboard", async ({ page }) => {
  await page.goto("/registro");
  await acceptCookies(page);

  await page.fill("#orgNome", orgNome);
  await page.fill("#adminNome", "Admin E2E");
  await page.fill("#adminEmail", adminEmail);
  await page.fill("#senha", TEST_PASSWORD);
  await page.fill("#confirmarSenha", TEST_PASSWORD);
  await page.check("#privacidade");
  await page.click("button[type=submit]");

  await page.waitForURL("**/onboarding");
  await expect(page.getByText("Sobre a organização")).toBeVisible();

  // Passo 1 -> 2
  await page.getByRole("button", { name: /Próximo/ }).click();
  await expect(page.getByText("Identidade visual")).toBeVisible();

  // Passo 2 -> 3 (Plano, gated pelo Stripe)
  await page.getByRole("button", { name: /Próximo/ }).click();
  await expect(page.getByText("Escolha seu plano")).toBeVisible();

  // O botão de teste grátis dispara o checkout do Stripe com context=trial.
  // Interceptamos a chamada (sem sair da página) para provar o wiring sem exigir
  // chaves do Stripe no CI.
  let checkoutContext: string | undefined;
  await page.route("**/api/stripe/checkout", async (route) => {
    checkoutContext = (route.request().postDataJSON() as { context?: string })?.context;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ error: "e2e-stub" }),
    });
  });
  await page.getByRole("button", { name: /Testar grátis por 10 dias/ }).click();
  await expect.poll(() => checkoutContext).toBe("trial");
  await page.unroute("**/api/stripe/checkout");

  // Simula o retorno do Stripe Checkout com sucesso — o wizard reentra no passo 4.
  await page.goto("/onboarding?checkout=success");
  await expect(page.getByText("Terminologia da comunidade")).toBeVisible();

  // Passo 4 -> 5 — NÃO preenche nenhum termo (caso padrão "usar termos padrão")
  await page.getByRole("button", { name: /Próximo/ }).click();
  await expect(page.getByText("primeiro grupo de formação")).toBeVisible();

  // Passo 5 -> conclui
  await page.fill("#grupoFormacaoNome", "Grupo E2E");
  await page.getByRole("button", { name: /Concluir/ }).click();

  // O 1º usuário da org é administrador (gestão) → MFA obrigatório: o gate leva
  // ao enrolamento "Proteja seu acesso" como passo final do onboarding. Conclui
  // o MFA e então chega ao dashboard.
  await completeMfaEnrollment(page);
  expect(page.url()).toContain("/dashboard");
});
