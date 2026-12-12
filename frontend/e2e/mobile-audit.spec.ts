import { test, type TestInfo } from "@playwright/test";
import path from "node:path";
import {
  createOrgWithAdmin,
  uniqueOrgName,
  uniqueEmail,
  TEST_PASSWORD,
  deleteOrgByName,
  disconnect,
  prisma,
} from "./helpers/db";
import { acceptCookies, login } from "./helpers/ui";
import { auditRoutes } from "./helpers/audit";
import { ROUTE_LIST } from "../src/components/layout/routes";

/**
 * Auditoria mobile das rotas de GESTÃO (app autenticado). Roda nos projetos
 * `mobile-iphone`/`mobile-android` (emulação de dispositivo sobre o chromium).
 * Checagens e regra do baseline: ver e2e/helpers/audit.ts.
 * Regravar baseline após corrigir/baixar o passivo: `UPDATE_BASELINE=1`.
 */

// Rotas que aparecem no menu (exclui nav:false — /viewer, /comentarios).
const ROTAS = ROUTE_LIST.filter((r) => r.nav !== false).map((r) => r.href);

const orgNome = uniqueOrgName();
const adminEmail = uniqueEmail("mobile-audit-admin");

const BASELINE_PATH = path.join(__dirname, "mobile-audit.baseline.json");
const UPDATING = process.env.UPDATE_BASELINE === "1";

test.beforeAll(async () => {
  const { orgId } = await createOrgWithAdmin({ orgNome, adminEmail, onboardingConcluido: true });
  await prisma.organizacao.update({
    where: { id: orgId },
    data: {
      planoAssinatura: "BASICO",
      status: "ATIVO",
      vocacionalHabilitado: true,
      formacaoEspecificaHabilitado: true,
    },
  });
  await prisma.formando.createMany({
    data: Array.from({ length: 6 }, (_, i) => ({
      organizacaoId: orgId,
      nome: `Mobile Audit Formando ${String(i + 1).padStart(2, "0")}`,
      estadoCivil: "solteiro",
      modalidade: "presencial",
      nivelFormativo: "discipulado",
      dataIngresso: new Date(),
      telefone: "11999999999",
      email: uniqueEmail(`ma-f${i}`),
    })),
  });
});

test.afterAll(async () => {
  await deleteOrgByName(orgNome);
  await disconnect();
});

test("auditoria mobile das rotas de gestão", async ({ page }, testInfo: TestInfo) => {
  test.setTimeout(ROTAS.length * 15_000 + 60_000);

  await page.goto("/login");
  await acceptCookies(page);
  await login(page, adminEmail, TEST_PASSWORD);
  await page.waitForURL("**/dashboard", { timeout: 45_000 });

  await auditRoutes({
    page,
    testInfo,
    routes: ROTAS,
    baselinePath: BASELINE_PATH,
    updating: UPDATING,
    isUnauthed: (pathname) => pathname.startsWith("/login"),
  });
});
