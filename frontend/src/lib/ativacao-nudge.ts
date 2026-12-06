import { prisma } from "@/lib/prisma";
import { sendAtivacaoNudgeEmail } from "@/lib/email";
import { logAction } from "@/lib/audit-log";
import { excludePlatformOrgWhere } from "@/lib/tenant-context";

// Só convida contas com algum "tempo de maturação" (evita nudge logo após o
// cadastro) e que não sejam abandonos antigos demais.
const MIN_DIAS_APOS_CADASTRO = 2;
const MAX_DIAS_APOS_CADASTRO = 30;

export interface AtivacaoNudgeResult {
  orgs: number;
  sent: number;
  failed: number;
}

/**
 * Envia o e-mail de nudge de ativação às organizações que se cadastraram mas
 * ainda NÃO iniciaram o teste (sem assinatura/cartão: status TRIAL +
 * trialExpiresAt null + stripeSubscriptionId null). Enviado UMA vez por org
 * (idempotente via auditLog `ativacao_nudge_email`). Usado pelo cron diário.
 */
export async function enviarNudgesAtivacao(): Promise<AtivacaoNudgeResult> {
  const agora = new Date();
  const limiteRecente = new Date(agora.getTime() - MIN_DIAS_APOS_CADASTRO * 86_400_000);
  const limiteAntigo = new Date(agora.getTime() - MAX_DIAS_APOS_CADASTRO * 86_400_000);

  const orgsNaoAtivadas = await prisma.organizacao.findMany({
    where: {
      ...excludePlatformOrgWhere,
      status: "TRIAL",
      trialExpiresAt: null,
      stripeSubscriptionId: null,
      cortesia: false,
      criadoEm: { gte: limiteAntigo, lte: limiteRecente },
    },
    include: {
      usuarios: {
        where: { perfil: { in: ["administrador", "formador_geral"] }, ativo: true, deletedAt: null },
        select: { nome: true, email: true },
        take: 3,
      },
    },
  });

  let sent = 0;
  let failed = 0;
  let orgs = 0;

  for (const org of orgsNaoAtivadas) {
    // Envia uma única vez por org (sem janela de tempo no cooldown).
    const jaEnviado = await prisma.auditLog.findFirst({
      where: { organizacaoId: org.id, acao: "ativacao_nudge_email" },
    });
    if (jaEnviado) continue;

    let algumEnviado = false;
    for (const admin of org.usuarios) {
      const result = await sendAtivacaoNudgeEmail({
        organizacaoId: org.id,
        email: admin.email,
        nome: admin.nome,
        orgNome: org.nome,
      });
      if (result.sent) {
        sent++;
        algumEnviado = true;
      } else {
        failed++;
      }
    }

    if (algumEnviado) {
      orgs++;
      await logAction("ativacao_nudge_email", "system", undefined, {}, org.id);
    }
  }

  return { orgs, sent, failed };
}
