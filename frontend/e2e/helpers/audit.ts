import fs from "node:fs";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Checagens compartilhadas de auditoria mobile (app de gestão e portal). Cada
 * rota, em viewport de celular, passa por: screenshot (anexo), OVERFLOW
 * horizontal (gate duro), alvos de toque < 44px e acessibilidade axe (ambos
 * contra baseline — falha só em regressão nova). Ver mobile-audit.spec.ts e
 * portal-audit.spec.ts.
 */

export type RouteFindings = { axe: string[]; tap: string[] };
export type Baseline = Record<string, RouteFindings>;

export function loadBaseline(path: string): Baseline {
  try {
    return JSON.parse(fs.readFileSync(path, "utf8")) as Baseline;
  } catch {
    return {};
  }
}

export const slug = (href: string) =>
  href.replace(/^\//, "").replace(/\//g, "_") || "root";

export async function detectOverflow(
  page: Page,
): Promise<{ overflow: boolean; culpados: string[] }> {
  return page.evaluate(() => {
    const docW = document.documentElement.clientWidth;
    const culpados: string[] = [];
    const estoura = document.documentElement.scrollWidth > docW + 1;
    if (estoura) {
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>("*"))) {
        const r = el.getBoundingClientRect();
        if (r.width > docW + 1 && r.right > docW + 1) {
          const cls =
            typeof el.className === "string"
              ? el.className.split(/\s+/).slice(0, 3).join(".")
              : "";
          culpados.push(`${el.tagName.toLowerCase()}${cls ? "." + cls : ""} (${Math.round(r.width)}px)`);
          if (culpados.length >= 6) break;
        }
      }
    }
    return { overflow: estoura, culpados };
  });
}

export async function smallTapTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const MIN = 44;
    const sel =
      "a[href], button, [role=button], input:not([type=hidden]), select, textarea, [role=link], [role=switch], [role=checkbox]";
    const out = new Set<string>();
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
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

export async function axeViolations(page: Page): Promise<string[]> {
  const res = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  return res.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => v.id)
    .sort();
}

/**
 * Varre `routes` no device do projeto, coletando as 4 checagens por rota. Grava
 * screenshots (anexo + test-results), compara axe/tap ao baseline e asserta (ou
 * regrava o baseline quando `updating`). `isUnauthed(pathname)` pula rotas que
 * caíram em login/landing (guard/sessão). Overflow é sempre gate duro.
 */
export async function auditRoutes(opts: {
  page: Page;
  testInfo: TestInfo;
  routes: string[];
  baselinePath: string;
  updating: boolean;
  isUnauthed: (pathname: string) => boolean;
}): Promise<void> {
  const { page, testInfo, routes, baselinePath, updating, isUnauthed } = opts;
  const projeto = testInfo.project.name;
  const baseline = loadBaseline(baselinePath);
  const novoBaseline: Baseline = {};

  const overflowFalhas: string[] = [];
  const tapRegressoes: string[] = [];
  const axeRegressoes: string[] = [];
  const puladas: string[] = [];

  for (const rota of routes) {
    await page.goto(rota, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /Aceitar todos/i }).click({ timeout: 1500 }).catch(() => {});
    await page.waitForTimeout(1200);
    if (isUnauthed(new URL(page.url()).pathname)) {
      puladas.push(rota);
      continue;
    }

    const png = await page.screenshot({ fullPage: true });
    await testInfo.attach(`${projeto} ${rota}`, { body: png, contentType: "image/png" });
    const dir = `${testInfo.project.outputDir}/mobile-audit/${projeto}`;
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/${slug(rota)}.png`, png);

    const { overflow, culpados } = await detectOverflow(page);
    if (overflow) {
      overflowFalhas.push(`${rota} → scroll lateral; suspeitos: ${culpados.join(", ") || "(n/d)"}`);
    }

    const tap = await smallTapTargets(page);
    const axe = await axeViolations(page);
    const key = `${projeto}|${rota}`;
    novoBaseline[key] = { axe, tap };

    const base = baseline[key] ?? { axe: [], tap: [] };
    for (const id of axe) if (!base.axe.includes(id)) axeRegressoes.push(`${rota} → axe: ${id}`);
    for (const t of tap) if (!base.tap.includes(t)) tapRegressoes.push(`${rota} → toque pequeno: ${t}`);
  }

  if (updating) {
    const merged: Baseline = { ...loadBaseline(baselinePath), ...novoBaseline };
    fs.writeFileSync(baselinePath, JSON.stringify(merged, null, 2) + "\n");
    // eslint-disable-next-line no-console
    console.log(
      `[baseline ${projeto}] ${Object.keys(novoBaseline).length} rotas gravadas. ` +
        (overflowFalhas.length ? `OVERFLOW a corrigir:\n  ${overflowFalhas.join("\n  ")}` : "Sem overflow."),
    );
    return;
  }

  const resumo = [
    `Rotas auditadas: ${routes.length - puladas.length}/${routes.length} (${projeto})`,
    puladas.length ? `Puladas (redirect): ${puladas.join(", ")}` : "",
    "",
    overflowFalhas.length ? `⛔ OVERFLOW (gate):\n  ${overflowFalhas.join("\n  ")}` : "✅ Sem overflow horizontal.",
    axeRegressoes.length ? `⛔ Acessibilidade NOVA:\n  ${axeRegressoes.join("\n  ")}` : "✅ Sem regressão de acessibilidade.",
    tapRegressoes.length ? `⛔ Alvos de toque NOVOS:\n  ${tapRegressoes.join("\n  ")}` : "✅ Sem regressão de alvo de toque.",
  ]
    .filter(Boolean)
    .join("\n");
  await testInfo.attach("resumo-auditoria.txt", { body: resumo, contentType: "text/plain" });

  expect(
    [...overflowFalhas, ...axeRegressoes, ...tapRegressoes],
    `\n${resumo}\n\n(Se o passivo for esperado, regrave o baseline: UPDATE_BASELINE=1)\n`,
  ).toEqual([]);
}
