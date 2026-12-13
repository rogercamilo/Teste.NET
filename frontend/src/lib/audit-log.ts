/**
 * Structured audit logging with mandatory IP anonymization.
 * IPv4: last octet replaced by xxx  (192.168.1.150 → 192.168.1.xxx)
 * IPv6: truncated to first 4 groups (2001:db8:85a3::8a2e → 2001:db8:85a3:xxxx:…)
 *
 * Logs are written to stdout as JSON AND persisted in the AuditLog table (D2.8).
 */

import { isCloudflareIp } from "./cloudflare-ip";

export type AuditAction =
  | "login_success"
  | "login_failure"
  | "login_blocked"
  | "login_error"
  | "logout"
  | "user_created"
  | "user_updated"
  | "user_deleted"
  | "password_changed"
  | "document_uploaded"
  | "document_deleted"
  | "upload_rejected_malware"
  | "security_alert_sent"
  | "fidellis_sync_pull"
  | "fidellis_give"
  | "fidellis_pledge"
  | "fidellis_offboard"
  | "file_uploaded"
  | "file_deleted"
  | "smtp_config_changed"
  | "email_template_changed"
  | "email_test_sent"
  | "morada_created"
  | "morada_updated"
  | "morada_deleted"
  | "morada_etapa_encerrada"
  | "morada_nova_etapa"
  | "morada_datas_etapa_updated"
  | "grupo_formacao_created"
  | "grupo_formacao_updated"
  | "grupo_formacao_deleted"
  | "grupo_formacao_etapa_encerrada"
  | "grupo_formacao_nova_etapa"
  | "grupo_formacao_datas_etapa_updated"
  | "relatorio_grupo_exportado"
  | "relatorio_etapa_pdf_exportado"
  | "identificacao_visual_pdf_exportado"
  | "carometro_grupo_pdf_exportado"
  | "relatorio_exportado"
  | "progresso_etapa_updated"
  | "formando_created"
  | "formando_updated"
  | "formando_deleted"
  | "plano_created"
  | "plano_updated"
  | "plano_deleted"
  | "retiro_material_liberado"
  | "retiro_material_recolhido"
  | "grade_created"
  | "grade_updated"
  | "grade_deleted"
  | "grade_revised"
  | "formacao_created"
  | "formacao_updated"
  | "formacao_deleted"
  | "formacao_revised"
  | "agendamento_created"
  | "agendamento_updated"
  | "agendamento_deleted"
  | "presenca_registrada"
  | "presenca_lote_registrada"
  | "presenca_updated"
  | "presenca_deleted"
  | "comentario_created"
  | "comentario_updated"
  | "comentario_deleted"
  | "evento_created"
  | "evento_updated"
  | "evento_deleted"
  | "organizacao_updated"
  | "organizacao_created"
  | "organizacao_suspended"
  | "organizacao_reactivated"
  | "organizacao_cancelada"
  | "organizacao_plan_changed"
  | "convite_criado"
  | "convite_aceito"
  | "convite_cancelado"
  | "convite_expirado"
  | "dados_importados"
  | "onboarding_completed"
  | "stripe_checkout_iniciado"
  | "stripe_checkout_concluido"
  | "stripe_portal_acessado"
  | "stripe_assinatura_cancelada"
  | "stripe_pagamento_recebido"
  | "stripe_pagamento_falhou"
  | "account_deleted"
  | "organizacao_deleted"
  | "organizacao_cortesia_concedida"
  | "organizacao_cortesia_revogada"
  | "organizacao_trial_extended"
  | "dados_exportados"
  | "organizacao_exportada"
  | "mfa_enabled"
  | "mfa_disabled"
  | "mfa_recovery_used"
  | "mfa_recovery_regenerated"
  | "mfa_trusted_device_added"
  | "mfa_trusted_device_revoked"
  | "mfa_reset_by_admin"
  | "session_revoked"
  | "session_revoked_others"
  | "privacy_accepted"
  | "terms_accepted"
  | "audit_log_purged"
  | "deletion_request_processed"
  | "admin_credentials_reset"
  | "push_subscribed"
  | "push_unsubscribed"
  | "push_notification_sent"
  | "portal_login"
  | "portal_login_failure"
  | "portal_login_blocked"
  | "portal_login_wrong_portal"
  | "portal_ativado"
  | "portal_material_visualizado"
  | "portal_retiro_material_baixado"
  | "portal_reset_solicitado"
  | "portal_reset_concluido"
  | "portal_acesso_reenviado"
  | "portal_perfil_atualizado"
  | "relatorio_created"
  | "relatorio_updated"
  | "relatorio_finalizado"
  | "processo_eclesiastico_criado"
  | "processo_eclesiastico_atualizado"
  | "documento_eclesiastico_gerado"
  | "processo_eclesiastico_concluido"
  | "processo_eclesiastico_devolvido"
  | "livro_tomo_aberto"
  | "livro_tomo_encerrado"
  | "livro_termo_lavrado"
  | "livro_termo_retificado"
  | "livro_doc_assinado_anexado"
  | "promessa_registrada"
  | "vocacional_turma_criada"
  | "vocacional_turma_atualizada"
  | "vocacional_participacao_criada"
  | "vocacional_carta_recebida"
  | "vocacional_acompanhamento_registrado"
  | "vocacional_acompanhamento_lido"
  | "carta_etapa_registrada"
  | "vocacional_participacao_concluida"
  | "vocacional_participacao_arquivada"
  | "vocacional_leitura_criada"
  | "vocacional_leitura_editada"
  | "vocacional_leitura_removida"
  | "formacao_especifica_criada"
  | "formacao_especifica_atualizada"
  | "formacao_especifica_removida"
  | "formacao_especifica_inscricao_criada"
  | "formacao_especifica_inscricao_removida"
  | "grupo_leitura_criada"
  | "grupo_leitura_editada"
  | "grupo_leitura_removida"
  | "acompanhamento_formando_registrado"
  | "travessia_capitulo_lido"
  | "travessia_capitulo_desmarcado"
  | "travessia_partilha_registrada"
  | "travessia_partilha_removida"
  | "travessia_partilha_reacao"
  | "travessia_evangelizacao_registrada"
  | "travessia_evangelizacao_removida"
  | "travessia_mural_optin"
  | "travessia_mural_turma"
  | "password_reset_requested"
  | "password_reset_confirmed"
  | "lgpd_incident_notification_sent"
  | "plan_limit_email_enviado"
  | "trial_reminder_sent"
  | "trial_reminder_email"
  | "ativacao_nudge_sent"
  | "ativacao_nudge_email"
  | "agendamento_reminders_sent"
  | "formandos_risco_alertados"
  | "compromisso_created"
  | "compromisso_updated"
  | "compromisso_deleted"
  | "comunicado_sent"
  | "bulk_action_applied"
  | "db_pool_alert"
  | "leitura_massa_detectada"
  | "email_suppressed"
  | "email_send_skipped_suppressed"
  | "lead_subscribed"
  | "lead_confirmed"
  | "lead_unsubscribed"
  | "leads_exportados"
  | "acesso_antecipado_pedido"
  | "acesso_antecipado_exportados"
  | "depoimento_criado"
  | "depoimento_atualizado"
  | "depoimento_excluido"
  | "solicitacao_licenca_encaminhada";

export interface AuditEntry {
  timestamp: string;
  action: AuditAction;
  userId: string;
  organizacaoId?: string;
  ipAnon: string;
  details?: Record<string, unknown>;
}

export function anonymizeIp(ip: string | null | undefined): string {
  if (!ip) return "unknown";
  const cleaned = ip.split(",")[0].trim();

  if (cleaned.includes(".")) {
    const parts = cleaned.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
  }

  if (cleaned.includes(":")) {
    const groups = cleaned.split(":");
    return groups.slice(0, 4).join(":") + ":xxxx:xxxx:xxxx:xxxx";
  }

  return "unknown";
}

export function getClientIpFromHeaders(headers: Headers): string {
  // Only trust forwarded headers when explicitly behind a known reverse proxy.
  // Without TRUST_PROXY=true an attacker can spoof these headers to bypass rate limits.
  if (process.env.TRUST_PROXY === "true") {
    // x-envoy-external-address: o IP do cliente que o próprio Envoy do Railway calcula.
    // É um valor único e NÃO-spoofável — diferente do primeiro item de X-Forwarded-For,
    // que o Envoy apenas anexa, deixando qualquer valor forjado pelo cliente à frente.
    // Fonte canônica do IP real no Railway; crítico num produto multi-tenant para impedir
    // que um atacante forje o IP de um tenant e esgote o rate-limit dos seus usuários.
    const envoy = headers.get("x-envoy-external-address")?.trim();

    // Atrás do proxy da Cloudflare (nuvem laranja), o peer imediato reportado pelo
    // Envoy é um IP de EGRESS da Cloudflare — não o visitante. O IP real vem em
    // CF-Connecting-IP (setado/reescrito pela Cloudflare, não-spoofável PARA quem
    // passa por ela). Só confiamos nele quando o peer é comprovadamente Cloudflare:
    // isso barra spoof de um atacante que bata direto no origin do Railway forjando
    // o header. Fora da Cloudflare (envoy não-CF) o ramo é inerte — retrocompatível.
    if (envoy && isCloudflareIp(envoy)) {
      const cf = headers.get("cf-connecting-ip")?.trim();
      if (cf) return cf;
    }
    if (envoy) return envoy;

    // Fallback (ambientes sem Envoy): usa o ÚLTIMO hop do X-Forwarded-For — o que o proxy
    // confiável anexou — nunca o primeiro, que é controlado pelo cliente.
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
      const hops = forwarded.split(",").map((h) => h.trim()).filter(Boolean);
      if (hops.length > 0) return hops[hops.length - 1];
    }
  }
  return headers.get("x-real-ip") ?? "unknown";
}

/** Extrai o IP do cliente de uma Request (rotas de API). Para Server Components,
 *  use `getClientIpFromHeaders(await headers())`. */
export function getClientIp(request: Request): string {
  return getClientIpFromHeaders(request.headers);
}

export function logError(
  tag: string,
  err: unknown,
  context?: Record<string, unknown>
): void {
  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      tag,
      message: err instanceof Error ? err.message : String(err),
      ...(err instanceof Error && err.stack && process.env.NODE_ENV !== "production"
        ? { stack: err.stack.split("\n").slice(0, 5) }
        : {}),
      ...context,
    })
  );
}

function sanitizeLogValue(val: unknown): unknown {
  if (typeof val === "string") return val.replace(/[\r\n\t]/g, " ").slice(0, 500);
  if (Array.isArray(val)) return val.map(sanitizeLogValue);
  if (val && typeof val === "object") {
    return Object.fromEntries(
      Object.entries(val as Record<string, unknown>).map(([k, v]) => [k, sanitizeLogValue(v)])
    );
  }
  return val;
}

export function logAction(
  action: AuditAction,
  userId: string | undefined,
  ip: string | undefined,
  details?: Record<string, unknown>,
  organizacaoId?: string
): void {
  const entry: AuditEntry = {
    timestamp: new Date().toISOString(),
    action,
    userId: userId ?? "anonymous",
    ...(organizacaoId ? { organizacaoId } : {}),
    ipAnon: anonymizeIp(ip),
    ...(details ? { details: sanitizeLogValue(details) as Record<string, unknown> } : {}),
  };
  console.log(JSON.stringify(entry));

  // Persistência assíncrona no banco (D2.8) — não bloqueia a resposta
  persistAuditLog(entry, organizacaoId).catch(() => {});
}

async function persistAuditLog(
  entry: AuditEntry,
  organizacaoId?: string
): Promise<void> {
  try {
    const { prisma } = await import("@/lib/prisma");
    await prisma.auditLog.create({
      data: {
        acao: entry.action,
        usuarioId: entry.userId !== "anonymous" ? entry.userId : null,
        organizacaoId: organizacaoId ?? null,
        ip: entry.ipAnon,
        detalhes: (entry.details as object) ?? null,
      },
    });
  } catch {
    // Falha silenciosa — o log em stdout já foi gravado
  }
}
