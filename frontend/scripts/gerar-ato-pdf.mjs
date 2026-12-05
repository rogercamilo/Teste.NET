// Gera o PDF do Ato de Indicação de Encarregado (DPO) a partir do HTML.
// Rodar de dentro de frontend/:  node scripts/gerar-ato-pdf.mjs
import { chromium } from "playwright";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { existsSync } from "fs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FRONTEND = join(__dirname, "..");

const INPUT = join(FRONTEND, "docs", "ato-indicacao-encarregado.html");
const OUTPUT = join(FRONTEND, "docs", "Ato-Indicacao-Encarregado-DPO-Formattio.pdf");

if (!existsSync(INPUT)) {
  console.error("HTML não encontrado:", INPUT);
  process.exit(1);
}

console.log("Gerando PDF do ato de indicação...");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("file:///" + INPUT.replace(/\\/g, "/"), { waitUntil: "networkidle" });
await page.pdf({
  path: OUTPUT,
  format: "A4",
  printBackground: true,
});
await browser.close();
console.log("PDF gerado:", OUTPUT);
