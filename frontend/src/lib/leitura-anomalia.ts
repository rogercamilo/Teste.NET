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

// Chave do bucket = `${userId}:${tipo}` — cada tipo de recurso (ficha, dossiê…)
// tem contagem independente, para um não diluir a rajada do outro.
const byBucket = new Map<string, Tracker>();
let lastCleanup = Date.now();
const CLEANUP_INTERVAL = 10 * 60_000;

function cleanup(now: number): void {
  for (const [key, t] of byBucket) {
    const janelaExpirada = now - t.windowStart >= WINDOW_MS;
    const cooldownExpirado = now - t.lastAlert >= ALERT_COOLDOWN_MS;
    if (janelaExpirada && cooldownExpirado) byBucket.delete(key);
  }
}

/**
 * Registra a leitura de um recurso individual (ficha, dossiê…) e dispara o alerta
 * se o padrão for anômalo (muitos registros DISTINTOS do mesmo tipo numa janela).
 * Chamada em fire-and-forget; nunca lança.
 *
 * `tipo` é o discriminador ESTÁVEL do bucket (ex.: "ficha_formando") — leituras do
 * mesmo recurso pela página e pela API devem usar o mesmo `tipo` para agregarem.
 */
export function registrarLeituraRecurso(opts: {
  userId?: string;
  organizacaoId?: string;
  ip?: string;
  tipo: string;
  recursoId: string;
}): void {
  const { userId, organizacaoId, ip, tipo, recursoId } = opts;
  if (!userId || !recursoId) return;

  try {
    const now = Date.now();
    if (now - lastCleanup >= CLEANUP_INTERVAL) {
      cleanup(now);
      lastCleanup = now;
    }

    const bucketKey = `${userId}:${tipo}`;
    let t = byBucket.get(bucketKey);
    if (!t || now - t.windowStart >= WINDOW_MS) {
      // Janela nova: preserva o lastAlert para honrar o cooldown entre rajadas.
      t = { ids: new Set(), windowStart: now, lastAlert: t?.lastAlert ?? 0 };
      byBucket.set(bucketKey, t);
    }
    t.ids.add(recursoId);

    if (t.ids.size >= THRESHOLD && now - t.lastAlert >= ALERT_COOLDOWN_MS) {
      t.lastAlert = now;
      logAction(
        "leitura_massa_detectada",
        userId,
        ip,
        {
          recurso: tipo,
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

/** Atalho para a leitura de ficha de formando (o recurso mais sensível). */
export function registrarLeituraFicha(opts: {
  userId?: string;
  organizacaoId?: string;
  ip?: string;
  fichaId: string;
}): void {
  registrarLeituraRecurso({
    userId: opts.userId,
    organizacaoId: opts.organizacaoId,
    ip: opts.ip,
    tipo: "ficha_formando",
    recursoId: opts.fichaId,
  });
}
