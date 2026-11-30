#!/usr/bin/env node
// Gate de vulnerabilidades de dependências.
//
// Falha (exit 1) quando há advisory HIGH/CRITICAL em dependência de PRODUÇÃO que
// NÃO esteja na allowlist (`frontend/.audit-allowlist.json`). Zero dependências
// novas — só parseia o JSON do `npm audit`.
//
// Uso no CI: roda SÓ em pull_request (ver job `dependency-gate` em ci.yml); nunca
// entra no caminho de deploy (deploy = push em master, needs [ci, e2e]). Isso
// barra CVE nova chegando por PR sem reintroduzir o estrangulamento de deploy do
// incidente 2026-07-23. Local: `npm run audit:gate`.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BLOQUEANTES = new Set(["high", "critical"]);
const allowlistPath = fileURLToPath(new URL("../.audit-allowlist.json", import.meta.url));

/** Extrai o id GHSA de uma URL de advisory; senão cai no id numérico do npm. */
function chaveAdvisory(via) {
  const m = typeof via.url === "string" && via.url.match(/GHSA-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}-[23456789cfghjmpqrvwx]{4}/i);
  if (m) return m[0];
  if (via.source != null) return `npm:${via.source}`;
  return via.title ?? "desconhecido";
}

function carregarAllowlist() {
  try {
    const parsed = JSON.parse(readFileSync(allowlistPath, "utf8"));
    const mapa = new Map();
    for (const item of parsed.allow ?? []) if (item.ghsa) mapa.set(item.ghsa, item);
    return mapa;
  } catch {
    return new Map();
  }
}

function rodarAudit() {
  // `npm audit` sai com código ≠0 quando acha vulns — capturamos o stdout mesmo
  // no throw. `shell: true` (default do execSync) resolve npm/npm.cmd nos dois SOs.
  try {
    return execSync("npm audit --omit=dev --json", { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  } catch (e) {
    const out = e.stdout?.toString?.() ?? "";
    if (out) return out;
    throw new Error("Falha ao executar `npm audit`: " + (e.message ?? e), { cause: e });
  }
}

const allow = carregarAllowlist();
const audit = JSON.parse(rodarAudit());
const vulnerabilidades = audit.vulnerabilities ?? {};

const ofensores = new Map(); // ghsa -> { pkg, severity, title, ghsa }
const allowlistUsada = new Set();

for (const [pkg, v] of Object.entries(vulnerabilidades)) {
  if (!BLOQUEANTES.has(v.severity)) continue;
  for (const via of v.via) {
    if (typeof via !== "object") continue; // string = aponta p/ advisory de outro pacote
    if (!BLOQUEANTES.has(via.severity)) continue;
    const ghsa = chaveAdvisory(via);
    if (allow.has(ghsa)) {
      allowlistUsada.add(ghsa);
      continue;
    }
    if (!ofensores.has(ghsa)) {
      ofensores.set(ghsa, { pkg: via.name ?? pkg, severity: via.severity, title: via.title, ghsa });
    }
  }
}

// Transparência: lista os resíduos aceitos que o gate ignorou, com validade.
const hoje = new Date().toISOString().slice(0, 10);
if (allowlistUsada.size) {
  console.log("Resíduos aceitos (allowlist) ignorados pelo gate:");
  for (const ghsa of allowlistUsada) {
    const item = allow.get(ghsa);
    const expirado = item.expires && item.expires < hoje ? "  ⚠️ VENCIDO — revisar" : "";
    console.log(`  • ${ghsa} — ${item.package ?? ""}${item.expires ? ` (revisar até ${item.expires})` : ""}${expirado}`);
  }
  console.log("");
}

if (ofensores.size === 0) {
  console.log("✅ Gate de dependências: nenhuma CVE high/critical NOVA em produção.");
  process.exit(0);
}

console.error(`❌ Gate de dependências: ${ofensores.size} CVE(s) high/critical de produção fora da allowlist:\n`);
for (const o of ofensores.values()) {
  console.error(`  • [${o.severity.toUpperCase()}] ${o.pkg} — ${o.title}`);
  console.error(`    ${o.ghsa}`);
}
console.error(`\nResolva com \`npm audit fix\` (ou upgrade dedicado). Se for resíduo aceito/`);
console.error(`não-explorável, adicione o GHSA a frontend/.audit-allowlist.json com motivo e validade.`);
process.exit(1);
