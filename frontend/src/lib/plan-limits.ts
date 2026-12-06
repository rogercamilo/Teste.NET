import { prisma } from "@/lib/prisma";
import type { PlanoAssinatura } from "@prisma/client";
import { logAction } from "@/lib/audit-log";
import { sendPlanLimitReachedEmail } from "@/lib/email";

export interface PlanLimits {
  /** Total de usuários ativos (formandos + usuários da plataforma). 0 = sem assinatura ativa. */
  usuarios: number;
  storageBytes: number;
  /**
   * Nº de estruturas de Formação Específica (GrupoFormacao tipo="especifica") que
   * a org pode manter. O módulo Vocacional NÃO entra nesta cota (é incluído). 0 =
   * sem assinatura ativa.
   */
  formacoesEspecificas: number;
}

// GRATUITO = 0 → bloqueia adição de qualquer usuário (estado sem assinatura)
const LIMITS: Record<PlanoAssinatura, PlanLimits> = {
  GRATUITO:     { usuarios: 0,        storageBytes: 0,                          formacoesEspecificas: 0 },
  BASICO:       { usuarios: 60,       storageBytes: 2  * 1024 * 1024 * 1024,    formacoesEspecificas: 3 },
  INTERMEDIARIO:{ usuarios: 140,      storageBytes: 10 * 1024 * 1024 * 1024,    formacoesEspecificas: 9 },
  AVANCADO:     { usuarios: 350,      storageBytes: 30 * 1024 * 1024 * 1024,    formacoesEspecificas: 17 },
  PERSONALIZADO:{ usuarios: Infinity, storageBytes: Infinity,                   formacoesEspecificas: Infinity },
};

export function getLimits(plano: PlanoAssinatura): PlanLimits {
  return LIMITS[plano];
}

export interface LimitCheckResult {
  allowed: boolean;
  reason?: string;
  current?: number;
  limit?: number;
  percentUsed?: number;
}

// ── Helper interno ────────────────────────────────────────────────────────────

type OrgAccess =
  | { ok: true; planoAssinatura: PlanoAssinatura; usuariosContratados: number | null }
  | { ok: false; reason: string };

async function fetchOrgForLimits(orgId: string): Promise<OrgAccess> {
  const org = await prisma.organizacao.findUnique({
    where: { id: orgId },
    select: { planoAssinatura: true, status: true, trialExpiresAt: true, cortesia: true, cortesiaExpiresAt: true, usuariosContratados: true },
  });
  if (!org) return { ok: false, reason: "Organização não encontrada" };
  if (org.status === "SUSPENSO" || org.status === "CANCELADO") {
    return { ok: false, reason: "Conta suspensa ou cancelada" };
  }
  // Cortesia vigente concede acesso ativo (limites do tier concedido) — nunca é
  // tratada como avaliação, então o bloqueio de trial expirado não se aplica.
  const cortesiaVigente = org.cortesia && (!org.cortesiaExpiresAt || org.cortesiaExpiresAt > new Date());
  if (!cortesiaVigente && org.status === "TRIAL" && org.trialExpiresAt && org.trialExpiresAt < new Date()) {
    return { ok: false, reason: "Período de avaliação expirado" };
  }
  return { ok: true, planoAssinatura: org.planoAssinatura, usuariosContratados: org.usuariosContratados };
}

/**
 * Teto efetivo de usuários. No PERSONALIZADO self-service a capacidade é a
 * contratada no checkout (usuariosContratados); quando null (PERSONALIZADO gerido
 * pelo time), permanece ilimitado. Demais planos usam a tabela estática.
 */
function limiteUsuarios(plano: PlanoAssinatura, usuariosContratados: number | null): number {
  if (plano === "PERSONALIZADO") return usuariosContratados ?? Infinity;
  return getLimits(plano).usuarios;
}

// ── Verificação de limite de usuários ────────────────────────────────────────

/** Verifica se a org pode adicionar um novo usuário (formando ou usuário da plataforma). */
export async function canAddUser(orgId: string): Promise<LimitCheckResult> {
  const org = await fetchOrgForLimits(orgId);
  if (!org.ok) return { allowed: false, reason: org.reason };

  const limiteUsuariosEfetivo = limiteUsuarios(org.planoAssinatura, org.usuariosContratados);

  if (limiteUsuariosEfetivo === 0) {
    return {
      allowed: false,
      reason: "Sem assinatura ativa. Assine um plano para continuar.",
    };
  }

  if (limiteUsuariosEfetivo === Infinity) return { allowed: true };

  const [formandosCount, usuariosCount] = await Promise.all([
    prisma.formando.count({ where: { organizacaoId: orgId, deletedAt: null } }),
    prisma.usuario.count({ where: { organizacaoId: orgId, deletedAt: null } }),
  ]);

  const current = formandosCount + usuariosCount;
  const percentUsed = Math.round((current / limiteUsuariosEfetivo) * 100);

  if (current >= limiteUsuariosEfetivo) {
    return {
      allowed: false,
      reason: `Limite de ${limiteUsuariosEfetivo} usuários ativos atingido no plano atual`,
      current,
      limit: limiteUsuariosEfetivo,
      percentUsed,
    };
  }
  return { allowed: true, current, limit: limiteUsuariosEfetivo, percentUsed };
}

/** @deprecated Use canAddUser. Grupos de formação são ilimitados em todos os planos. */
export async function canAddGrupoFormacao(): Promise<LimitCheckResult> {
  return { allowed: true };
}

/**
 * Verifica se a org pode criar mais uma estrutura de Formação Específica. A cota
 * depende do plano (lib/plan-limits). O módulo Vocacional não conta aqui.
 * `reason` é propagado ao cliente, que escolhe a mensagem por papel (admin →
 * contratar plano; demais → falar com o admin).
 */
export async function canAddFormacaoEspecifica(orgId: string): Promise<LimitCheckResult> {
  const org = await fetchOrgForLimits(orgId);
  if (!org.ok) return { allowed: false, reason: org.reason };

  const limit = getLimits(org.planoAssinatura).formacoesEspecificas;

  if (limit === 0) {
    return { allowed: false, reason: "Sem assinatura ativa. Assine um plano para criar formações específicas." };
  }
  if (limit === Infinity) return { allowed: true };

  const current = await prisma.grupoFormacao.count({
    where: { organizacaoId: orgId, tipo: "especifica" },
  });
  const percentUsed = Math.round((current / limit) * 100);

  if (current >= limit) {
    return {
      allowed: false,
      reason: `Limite de ${limit} formações específicas atingido no plano atual`,
      current,
      limit,
      percentUsed,
    };
  }
  return { allowed: true, current, limit, percentUsed };
}

/** @deprecated Use canAddUser. */
export async function canAddFormando(orgId: string): Promise<LimitCheckResult> {
  return canAddUser(orgId);
}

// ── Verificação de armazenamento ──────────────────────────────────────────────

export async function canUpload(orgId: string, sizeBytes: number): Promise<LimitCheckResult> {
  const org = await fetchOrgForLimits(orgId);
  if (!org.ok) return { allowed: false, reason: org.reason };

  const limits = getLimits(org.planoAssinatura);
  if (limits.storageBytes === Infinity) return { allowed: true };

  if (limits.storageBytes === 0) {
    return { allowed: false, reason: "Sem assinatura ativa. Assine um plano para fazer uploads." };
  }

  const result = await prisma.arquivo.aggregate({
    where: { organizacaoId: orgId },
    _sum: { tamanho: true },
  });
  const usedBytes = result._sum.tamanho ?? 0;
  const afterBytes = usedBytes + sizeBytes;
  const percentUsed = Math.round((afterBytes / limits.storageBytes) * 100);

  if (afterBytes > limits.storageBytes) {
    const limitGb = (limits.storageBytes / (1024 * 1024 * 1024)).toFixed(0);
    return {
      allowed: false,
      reason: `Limite de armazenamento de ${limitGb} GB atingido`,
      current: usedBytes,
      limit: limits.storageBytes,
      percentUsed,
    };
  }
  return { allowed: true, current: usedBytes, limit: limits.storageBytes, percentUsed };
}

// ── Uso atual ─────────────────────────────────────────────────────────────────

export async function getUsage(orgId: string) {
  const org = await prisma.organizacao.findUnique({
    where: { id: orgId },
    select: { planoAssinatura: true, usuariosContratados: true },
  });
  if (!org) throw new Error("Organização não encontrada");

  const limits = getLimits(org.planoAssinatura);
  const limiteUsuariosEfetivo = limiteUsuarios(org.planoAssinatura, org.usuariosContratados);

  const [formandosCount, usuariosCount, storageResult, especificasCount] = await Promise.all([
    prisma.formando.count({ where: { organizacaoId: orgId, deletedAt: null } }),
    prisma.usuario.count({ where: { organizacaoId: orgId, deletedAt: null } }),
    prisma.arquivo.aggregate({ where: { organizacaoId: orgId }, _sum: { tamanho: true } }),
    prisma.grupoFormacao.count({ where: { organizacaoId: orgId, tipo: "especifica" } }),
  ]);

  const totalUsuarios = formandosCount + usuariosCount;
  const storageBytes = storageResult._sum.tamanho ?? 0;
  const usuariosLimit = limiteUsuariosEfetivo === Infinity || limiteUsuariosEfetivo === 0 ? null : limiteUsuariosEfetivo;
  const storageLimit = limits.storageBytes === Infinity || limits.storageBytes === 0 ? null : limits.storageBytes;
  const especificasLimit =
    limits.formacoesEspecificas === Infinity || limits.formacoesEspecificas === 0 ? null : limits.formacoesEspecificas;

  return {
    plano: org.planoAssinatura,
    usuarios: {
      current: totalUsuarios,
      limit: usuariosLimit,
      percentUsed: usuariosLimit ? Math.round((totalUsuarios / usuariosLimit) * 100) : 0,
    },
    storage: {
      current: storageBytes,
      limit: storageLimit,
      percentUsed: storageLimit ? Math.round((storageBytes / storageLimit) * 100) : 0,
    },
    formacoesEspecificas: {
      current: especificasCount,
      limit: especificasLimit,
      percentUsed: especificasLimit ? Math.round((especificasCount / especificasLimit) * 100) : 0,
    },
  };
}

export type UsageInfo = Awaited<ReturnType<typeof getUsage>>;

// ── Notificação de limite AVANCADO ────────────────────────────────────────────

const NOTIFY_COOLDOWN_DAYS = 7;

/**
 * Quando uma org AVANCADO bate no limite, envia um e-mail aos admins sugerindo
 * o upgrade para PERSONALIZADO. Respeita cooldown de 7 dias por tipo de limite.
 * Fire-and-forget — não bloqueia a resposta da API.
 */
export function notifyAvancadoLimitIfNeeded(
  orgId: string,
  tipoLimite: "usuarios" | "storage"
): void {
  doNotify(orgId, tipoLimite).catch(() => {});
}

async function doNotify(
  orgId: string,
  tipoLimite: "usuarios" | "storage"
): Promise<void> {
  const org = await prisma.organizacao.findUnique({
    where: { id: orgId },
    select: { nome: true, planoAssinatura: true },
  });
  if (!org || org.planoAssinatura !== "AVANCADO") return;

  const cooldownDate = new Date(Date.now() - NOTIFY_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
  const recent = await prisma.auditLog.findFirst({
    where: {
      organizacaoId: orgId,
      acao: "plan_limit_email_enviado",
      detalhes: { path: ["tipoLimite"], equals: tipoLimite },
      criadoEm: { gte: cooldownDate },
    },
  });
  if (recent) return;

  const admins = await prisma.usuario.findMany({
    where: { organizacaoId: orgId, perfil: "administrador", deletedAt: null, ativo: true },
    select: { id: true, email: true },
  });
  if (admins.length === 0) return;

  for (const admin of admins) {
    await sendPlanLimitReachedEmail({
      organizacaoId: orgId,
      email: admin.email,
      orgNome: org.nome,
      tipoLimite,
    });
  }

  logAction("plan_limit_email_enviado", "system", undefined, { tipoLimite }, orgId);
}
