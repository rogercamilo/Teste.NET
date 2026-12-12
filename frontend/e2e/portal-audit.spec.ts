import { test, expect, type TestInfo } from "@playwright/test";
import path from "node:path";
import {
  createOrgWithAdmin,
  uniqueOrgName,
  uniqueEmail,
  scryptHash,
  deleteOrgByName,
  disconnect,
  prisma,
} from "./helpers/db";
import { auditRoutes } from "./helpers/audit";

/**
 * Auditoria mobile do PORTAL DO FORMANDO — a superfície de fato mobile-first.
 * Roda nos projetos `mobile-iphone`/`mobile-android`. Checagens e regra do
 * baseline: ver e2e/helpers/audit.ts. Login via API (POST /api/portal/login,
 * cookie httpOnly no contexto). Regravar baseline: `UPDATE_BASELINE=1`.
 */

// Rotas autenticadas do portal do formando (exclui /portal/vocacional, que é do
// vocacionado, e /portal/dashboard/material/[id], que exige um agendamento real).
const ROTAS = ["/portal/dashboard", "/portal/perfil", "/portal/solicitacoes", "/portal/contribuir"];

const orgNome = uniqueOrgName();
const formandoEmail = uniqueEmail("portal-audit-formando");
const SENHA = "PortalE2e@2026";

const BASELINE_PATH = path.join(__dirname, "portal-audit.baseline.json");
const UPDATING = process.env.UPDATE_BASELINE === "1";

test.beforeAll(async () => {
  const { orgId } = await createOrgWithAdmin({
    orgNome,
    adminEmail: uniqueEmail("portal-audit-admin"),
    onboardingConcluido: true,
  });
  await prisma.organizacao.update({
    where: { id: orgId },
    data: { planoAssinatura: "BASICO", status: "ATIVO" },
  });
  const morada = await prisma.grupoFormacao.create({
    data: { organizacaoId: orgId, nome: "Morada Portal Audit", nivelFormativo: "discipulado" },
  });
  // Formando com senha (portal) e sem participação vocacional → audiência "formando".
  await prisma.formando.create({
    data: {
      organizacaoId: orgId,
      grupoFormacaoId: morada.id,
      nome: "Portal Audit Formando",
      estadoCivil: "solteiro",
      modalidade: "presencial",
      nivelFormativo: "discipulado",
      dataIngresso: new Date(),
      telefone: "11999999999",
      email: formandoEmail,
      passwordHash: scryptHash(SENHA),
      ativo: true,
    },
  });
});

test.afterAll(async () => {
  await deleteOrgByName(orgNome);
  await disconnect();
});

test("auditoria mobile do portal do formando", async ({ page }, testInfo: TestInfo) => {
  test.setTimeout(ROTAS.length * 15_000 + 60_000);

  // Login via API — o cookie httpOnly do portal fica no contexto da página.
  const res = await page.request.post("/api/portal/login", {
    data: { email: formandoEmail, senha: SENHA, portal: "formando" },
  });
  expect(res.ok(), `login do portal falhou: ${res.status()} ${await res.text()}`).toBeTruthy();

  await auditRoutes({
    page,
    testInfo,
    routes: ROTAS,
    baselinePath: BASELINE_PATH,
    updating: UPDATING,
    // Sem sessão, as rotas do portal caem na landing/login (/portal/formando ou /portal).
    isUnauthed: (pathname) => pathname === "/portal" || pathname.startsWith("/portal/formando"),
  });
});
