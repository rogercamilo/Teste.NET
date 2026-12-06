import { prisma } from "@/lib/prisma";
import { sendTrialExpiringEmail } from "@/lib/email";
import { logAction } from "@/lib/audit-log";
import { TRIAL_EMAIL_AVISO_DIAS } from "@/lib/trial";

// Reenvio no máximo ~1x/dia por org, mesmo que o cron rode com frequência maior.
const COOLDOWN_MS = 20 * 60 * 60 * 1000;

export interface TrialReminderResult {
  orgs: number;
  sent: number;
  failed: number;
}

/**
 * Envia o e-mail de "seu teste expira em X dias" aos administradores/formadores
 * gerais das orgs em teste que terminam dentro de TRIAL_EMAIL_AVISO_DIAS. Idempotente
 * no dia via cooldown por org (auditLog `trial_reminder_email`). Usado pelo cron
 * diário e pelo disparo manual do super-admin.
 */
export async function enviarLembretesTrial(): Promise<TrialReminderResult> {
  const agora = new Date();
  const limite = new Date(agora.getTime() + TRIAL_EMAIL_AVISO_DIAS * 86_400_000);
  const cooldownDate = new Date(agora.getTime() - COOLDOWN_MS);

  const orgsExpirando = await prisma.organizacao.findMany({
    where: {
      status: "TRIAL",
      cortesia: false,
      trialExpiresAt: { gte: agora, lte: limite },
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

  for (const org of orgsExpirando) {
    if (!org.trialExpiresAt) continue;

    const recente = await prisma.auditLog.findFirst({
      where: { organizacaoId: org.id, acao: "trial_reminder_email", criadoEm: { gte: cooldownDate } },
    });
    if (recente) continue;

    let algumEnviado = false;
    for (const admin of org.usuarios) {
      const result = await sendTrialExpiringEmail({
        organizacaoId: org.id,
        email: admin.email,
        nome: admin.nome,
        orgNome: org.nome,
        trialExpiresAt: org.trialExpiresAt,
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
      await logAction("trial_reminder_email", "system", undefined, {}, org.id);
    }
  }

  return { orgs, sent, failed };
}
