import { test, expect, type Page, type TestInfo } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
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
import { ROUTE_LIST } from "../src/components/layout/routes";

/**
 * Auditoria mobile das rotas de GESTÃO (app autenticado). Roda nos projetos
 * `mobile-iphone`/`mobile-android` (emulação de dispositivo sobre o chromium).
 * Para cada rota do menu (fonte única: routes.ts), em viewport de celular:
 *   1. SCREENSHOT (anexado ao relatório, para revisão visual);
 *   2. OVERFLOW horizontal — GATE DURO (scrollWidth > innerWidth = página estoura
 *      a largura e cria scroll lateral indevido). É o bug recorrente de layout;
 *   3. ALVOS DE TOQUE < 44x44px — baseline (falha só em regressão NOVA);
 *   4. ACESSIBILIDADE axe (WCAG A/AA, impacto serious/critical) — baseline.
 *
 * Baseline: e2e/mobile-audit.baseline.json registra o que já existe hoje, para o
 * gate pegar REGRESSÃO sem estrangular o deploy com o passivo atual. Para
 * regravá-lo após corrigir/baixar o passivo: `UPDATE_BASELINE=1 npm run test:e2e`.
 */

// Rotas que aparecem no menu (exclui nav:false — /viewer, /comentarios).
const ROTAS = ROUTE_LIST.filter((r) => r.nav !== false).map((r) => r.href);

const orgNome = uniqueOrgName();
const adminEmail = uniqueEmail("mobile-audit-admin");

const BASELINE_PATH = path.join(__dirname, "mobile-audit.baseline.json");
const UPDATING = process.env.UPDATE_BASELINE === "1";

type RouteFindings = { axe: string[]; tap: string[] };
type Baseline = Record<string, RouteFindings>;

function loadBaseline(): Baseline {
  try {
    return JSON.parse(fs.readFileSync(BASELINE_PATH, "utf8")) as Baseline;
  } catch {
    return {};
  }
}

const slug = (href: string) => href.replace(/^\//, "").replace(/\//g, "_") || "root";

test.beforeAll(async () => {
  const { orgId } = await createOrgWithAdmin({ orgNome, adminEmail, onboardingConcluido: true });
  await prisma.organizacao.update({
    where: { id: orgId },
    data: {
      planoAssinatura: "BASICO",
      status: "ATIVO",
      // Liga capacidades opcionais para as rotas gated (vocacional, FE) renderizarem.
      vocacionalHabilitado: true,
      formacaoEspecificaHabilitado: true,
    },
  });
  // Semeia alguns formandos para que listas/tabelas tenham conteúdo real (onde o
  // overflow costuma aparecer), em vez de só estados vazios.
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

// ── Coletores por página ───────────────────────────────────────────────────────

async function detectOverflow(page: Page): Promise<{ overflow: boolean; culpados: string[] }> {
  return page.evaluate(() => {
    const docW = document.documentElement.clientWidth;
    const culpados: string[] = [];
    // Tolerância de 1px para arredondamento sub-pixel.
    const estoura = document.documentElement.scrollWidth > docW + 1;
    if (estoura) {
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
        const r = el.getBoundingClientRect();
        if (r.width > docW + 1 && r.right > docW + 1) {
          const cls = typeof el.className === "string" ? el.className.split(/\s+/).slice(0, 3).join(".") : "";
          culpados.push(`${el.tagName.toLowerCase()}${cls ? "." + cls : ""} (${Math.round(r.width)}px)`);
          if (culpados.length >= 6) break;
        }
      }
    }
    return { overflow: estoura, culpados };
  });
}

async function smallTapTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const MIN = 44;
    const sel = "a[href], button, [role=button], input:not([type=hidden]), select, textarea, [role=link], [role=switch], [role=checkbox]";
    const out = new Set<string>();
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue; // invisível
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      // Padrão "visually hidden" (sr-only / inputs internos do base-ui Select):
      // clipados por clip-path ou totalmente transparentes — não são alvos reais.
      const clip = style.clipPath || (style as unknown as { webkitClipPath?: string }).webkitClipPath;
      if ((clip && clip !== "none") || style.opacity === "0") continue;
      if (r.width >= MIN && r.height >= MIN) continue;
      const nome =
        el.getAttribute("aria-label") ||
        (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 32) ||
        el.getAttribute("title") ||
        el.getAttribute("name") ||
        "(sem nome)";
      out.add(`${el.tagName.toLowerCase()}:"${nome}"`);
    }
    return Array.from(out);
  });
}

async function axeViolations(page: Page): Promise<string[]> {
  const res = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return res.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => v.id)
    .sort();
}

// ── Teste único: varre todas as rotas no device do projeto ─────────────────────

test("auditoria mobile das rotas de gestão", async ({ page }, testInfo: TestInfo) => {
  test.setTimeout(ROTAS.length * 15_000 + 60_000);

  const projeto = testInfo.project.name;
  const baseline = loadBaseline();
  const novoBaseline: Baseline = {};

  const overflowFalhas: string[] = [];
  const tapRegressoes: string[] = [];
  const axeRegressoes: string[] = [];
  const puladas: string[] = [];

  // Login (uma vez) — o contexto persiste por todo o teste.
  await page.goto("/login");
  await acceptCookies(page);
  await login(page, adminEmail, TEST_PASSWORD);
  await page.waitForURL("**/dashboard", { timeout: 45_000 });

  for (const rota of ROTAS) {
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await acceptCookies(page);
    // Rota pode redirecionar (guard de capacidade/sessão) → não audita o login.
    await page.waitForTimeout(1200);
    if (new URL(page.url()).pathname.startsWith("/login")) {
      puladas.push(rota);
      continue;
    }

    // 1. Screenshot (anexo + arquivo em test-results, que é gitignored).
    const png = await page.screenshot({ fullPage: true });
    await testInfo.attach(`${projeto} ${rota}`, { body: png, contentType: "image/png" });
    const dir = path.join(testInfo.project.outputDir, "mobile-audit", projeto);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${slug(rota)}.png`), png);

    // 2. Overflow — gate duro.
    const { overflow, culpados } = await detectOverflow(page);
    if (overflow) {
      overflowFalhas.push(`${rota} → scroll lateral; suspeitos: ${culpados.join(", ") || "(n/d)"}`);
    }

    // 3 e 4. Baseline de toque + axe.
    const tap = await smallTapTargets(page);
    const axe = await axeViolations(page);
    const key = `${projeto}|${rota}`;
    novoBaseline[key] = { axe, tap };

    const base = baseline[key] ?? { axe: [], tap: [] };
    for (const id of axe) if (!base.axe.includes(id)) axeRegressoes.push(`${rota} → axe: ${id}`);
    for (const t of tap) if (!base.tap.includes(t)) tapRegressoes.push(`${rota} → toque pequeno: ${t}`);
  }

  // Modo de regravação do baseline: persiste e não asserta. OVERFLOW não entra
  // no baseline (é gate duro, para corrigir) — só logamos para visibilidade.
  if (UPDATING) {
    // Mescla com o baseline em disco para não apagar as chaves do outro device
    // (iPhone e Android rodam em testes separados, em sequência).
    const merged: Baseline = { ...loadBaseline(), ...novoBaseline };
    fs.writeFileSync(BASELINE_PATH, JSON.stringify(merged, null, 2) + "\n");
    // eslint-disable-next-line no-console
    console.log(
      `[baseline ${projeto}] ${Object.keys(novoBaseline).length} rotas gravadas. ` +
        (overflowFalhas.length
          ? `OVERFLOW a corrigir:\n  ${overflowFalhas.join("\n  ")}`
          : "Sem overflow."),
    );
    return;
  }

  // Relatório legível no corpo do erro.
  const resumo = [
    `Rotas auditadas: ${ROTAS.length - puladas.length}/${ROTAS.length} (${projeto})`,
    puladas.length ? `Puladas (redirect): ${puladas.join(", ")}` : "",
    "",
    overflowFalhas.length ? `⛔ OVERFLOW (gate):\n  ${overflowFalhas.join("\n  ")}` : "✅ Sem overflow horizontal.",
    axeRegressoes.length ? `⛔ Acessibilidade NOVA:\n  ${axeRegressoes.join("\n  ")}` : "✅ Sem regressão de acessibilidade.",
    tapRegressoes.length ? `⛔ Alvos de toque NOVOS:\n  ${tapRegressoes.join("\n  ")}` : "✅ Sem regressão de alvo de toque.",
  ]
    .filter(Boolean)
    .join("\n");
  await testInfo.attach("resumo-auditoria-mobile.txt", { body: resumo, contentType: "text/plain" });

  expect(
    [...overflowFalhas, ...axeRegressoes, ...tapRegressoes],
    `\n${resumo}\n\n(Se o passivo for esperado, regrave o baseline: UPDATE_BASELINE=1)\n`,
  ).toEqual([]);
});
