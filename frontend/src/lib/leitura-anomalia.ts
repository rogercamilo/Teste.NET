/**
 * Detecção de anomalia de LEITURA (anti-scraping da ameaça "agente de IA logado").
 *
 * Rastreia, em memória e por usuário, quantas FICHAS DISTINTAS são lidas numa
 * janela curta. Quando o nº de fichas distintas cruza o limiar, emite UM evento
 * `leitura_massa_detectada` no AuditLog — que o cron `/api/cron/security-alerts`
 * agrega (ver `security-monitor.ts`) e transforma em e-mail aos super admins.
 *
 * É propositalmente BEST-EFFORT e NÃO-BLOQUEANTE: o objetivo é *detectar e
 * alertar*, nunca interromper a leitura de um usuário legítimo (o bloqueio duro
 * fica nos limitadores de taxa da API — `limiters.leituraFicha/leituraListagem`).
 *
 * O estado é por instância (não compartilhado via Upstash) de propósito: evita
 * I/O de rede no caminho quente de renderização da ficha. Numa varredura real o
 * volume estoura o limiar na própria instância que atende as requisições.
 */
import { logAction } from "@/lib/audit-log";

/** Janela de observação (ms). Override por env em produção, se necessário. */
const WINDOW_MS = Number(process.env.LEITURA_ANOMALIA_WINDOW_MS) || 5 * 60_000;

/**
 * Nº de fichas DISTINTAS na janela que caracteriza varredura. Um humano abre
 * pouquíssimas fichas por minuto; 80 distintas em 5 min (~1 a cada 3,75s, sem
 * pausa) é claramente não-humano. Ajustável por env.
 */
const THRESHOLD = Number(process.env.LEITURA_ANOMALIA_THRESHOLD) || 80;

/** Cooldown por usuário entre alertas — evita enxurrada de eventos iguais. */
const ALERT_COOLDOWN_MS = 30 * 60_000;

interface Tracker {
  ids: Set<string>;
  windowStart: number;
  lastAlert: number;
}

const byUser = new Map<string, Tracker>();
let lastCleanup = Date.now();
const CLEANUP_INTERVAL = 10 * 60_000;

function cleanup(now: number): void {
  for (const [key, t] of byUser) {
    const janelaExpirada = now - t.windowStart >= WINDOW_MS;
    const cooldownExpirado = now - t.lastAlert >= ALERT_COOLDOWN_MS;
    if (janelaExpirada && cooldownExpirado) byUser.delete(key);
  }
}

/**
 * Registra a leitura de uma ficha e dispara o alerta se o padrão for anômalo.
 * Chamada em fire-and-forget; nunca lança.
 */
export function registrarLeituraFicha(opts: {
  userId?: string;
  organizacaoId?: string;
  ip?: string;
  fichaId: string;
  /** Rótulo do recurso lido (ex.: "ficha_formando", "ficha_formando(api)"). */
  recurso?: string;
}): void {
  const { userId, organizacaoId, ip, fichaId, recurso = "ficha_formando" } = opts;
  if (!userId || !fichaId) return;

  try {
    const now = Date.now();
    if (now - lastCleanup >= CLEANUP_INTERVAL) {
      cleanup(now);
      lastCleanup = now;
    }

    let t = byUser.get(userId);
    if (!t || now - t.windowStart >= WINDOW_MS) {
      // Janela nova: preserva o lastAlert para honrar o cooldown entre rajadas.
      t = { ids: new Set(), windowStart: now, lastAlert: t?.lastAlert ?? 0 };
      byUser.set(userId, t);
    }
    t.ids.add(fichaId);

    if (t.ids.size >= THRESHOLD && now - t.lastAlert >= ALERT_COOLDOWN_MS) {
      t.lastAlert = now;
      logAction(
        "leitura_massa_detectada",
        userId,
        ip,
        {
          recurso,
          distintos: t.ids.size,
          janelaMin: Math.round(WINDOW_MS / 60_000),
        },
        organizacaoId
      );
      // Zera a contagem para medir a próxima rajada de forma limpa.
      t.ids = new Set();
      t.windowStart = now;
    }
  } catch {
    // Best-effort: jamais interrompe a leitura por causa da telemetria.
  }
}
