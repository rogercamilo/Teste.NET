import { prisma } from "@/lib/prisma";

/** Duração do período de teste, em dias. */
export const TRIAL_DIAS = 10;
/** A partir de quantos dias restantes o aviso NA TELA (banner + modal) é exibido. */
export const TRIAL_AVISO_DIAS = 5;
/**
 * A partir de quantos dias restantes o aviso POR E-MAIL é disparado. Menor que a
 * janela da tela (5) de propósito: o cliente vê o aviso na tela com antecedência
 * e só nos últimos dias passa a receber e-mail — reduzindo o incômodo por e-mail.
 */
export const TRIAL_EMAIL_AVISO_DIAS = 3;
/** Preço mensal do Básico exibido no aviso de cobrança automática (R$). */
export const TRIAL_PLANO_BASICO_PRECO = 97;

export interface TrialInfo {
  /** Org está em período de teste vigente (status TRIAL + data futura). */
  emTrial: boolean;
  /** Dias inteiros restantes até o fim do teste (0 se não aplicável). */
  diasRestantes: number;
  trialExpiresAt: string | null;
  /** Tem assinatura de teste no Stripe → vira Básico pago automaticamente no fim. */
  temAssinaturaTeste: boolean;
  /** emTrial && diasRestantes <= TRIAL_AVISO_DIAS — controla a exibição do aviso. */
  exibirAviso: boolean;
}

/** Dias inteiros restantes até `trialExpiresAt` (nunca negativo). Função pura. */
export function calcularDiasRestantes(trialExpiresAt: Date | null): number {
  if (!trialExpiresAt) return 0;
  return Math.max(0, Math.ceil((trialExpiresAt.getTime() - Date.now()) / 86_400_000));
}

/**
 * Lê apenas status/trialExpiresAt/assinatura do banco (sem chamar o Stripe) para
 * alimentar o banner de contagem regressiva nos layouts (app e portal).
 */
export async function getTrialInfo(orgId: string): Promise<TrialInfo> {
  const vazio: TrialInfo = {
    emTrial: false,
    diasRestantes: 0,
    trialExpiresAt: null,
    temAssinaturaTeste: false,
    exibirAviso: false,
  };

  const org = await prisma.organizacao.findUnique({
    where: { id: orgId },
    select: { status: true, trialExpiresAt: true, stripeSubscriptionId: true },
  });
  if (!org) return vazio;

  const emTrial =
    org.status === "TRIAL" && !!org.trialExpiresAt && org.trialExpiresAt.getTime() > Date.now();
  const diasRestantes = calcularDiasRestantes(org.trialExpiresAt);

  return {
    emTrial,
    diasRestantes,
    trialExpiresAt: org.trialExpiresAt?.toISOString() ?? null,
    temAssinaturaTeste: !!org.stripeSubscriptionId,
    exibirAviso: emTrial && diasRestantes <= TRIAL_AVISO_DIAS,
  };
}
