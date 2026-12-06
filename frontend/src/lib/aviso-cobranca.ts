import { prisma } from "@/lib/prisma";
import { calcularDiasRestantes, TRIAL_AVISO_DIAS, TRIAL_PLANO_BASICO_PRECO } from "@/lib/trial";

/** A partir de quantos dias restantes avisamos sobre a renovação anual. */
export const RENOVACAO_AVISO_DIAS = 10;

export type TipoAvisoCobranca = "pagamento_falhou" | "trial" | "renovacao_anual";

export interface AvisoCobranca {
  tipo: TipoAvisoCobranca;
  /** Título do modal. */
  titulo: string;
  /** Mensagem curta do banner. */
  mensagemBanner: string;
  /** Mensagem completa do modal. */
  mensagemModal: string;
  /** Estilo de urgência (cor + ícone de alerta). */
  urgente: boolean;
  /** Rótulo do CTA; null = aviso só informativo (sem botão de ação). */
  ctaLabel: string | null;
}

/**
 * Motor único dos avisos de cobrança na tela (banner + modal). Lê apenas o banco
 * (sem chamar o Stripe no render) e devolve O aviso mais importante por prioridade:
 * pagamento falhou > fim de teste > renovação anual.
 *
 * `canal` controla o alcance: no portal (formando/vocacionado) só o fim de teste
 * é relevante — avisos de pagamento/renovação são assunto da gestão.
 */
export async function getAvisoCobranca(
  orgId: string,
  canal: "app" | "portal"
): Promise<AvisoCobranca | null> {
  const org = await prisma.organizacao.findUnique({
    where: { id: orgId },
    select: {
      status: true,
      trialExpiresAt: true,
      stripeSubscriptionId: true,
      pagamentoFalhouEm: true,
      assinaturaRenovaEm: true,
      assinaturaIntervalo: true,
    },
  });
  if (!org) return null;

  const agora = Date.now();

  // 1) Pagamento falhou (dunning) — prioridade máxima; só no app.
  if (canal === "app" && org.pagamentoFalhouEm) {
    return {
      tipo: "pagamento_falhou",
      titulo: "Houve um problema com seu pagamento",
      mensagemBanner:
        "Não conseguimos processar seu pagamento. Atualize sua forma de pagamento para manter o acesso.",
      mensagemModal:
        "Não conseguimos processar a cobrança da sua assinatura. Atualize sua forma de pagamento para evitar a suspensão do acesso da sua comunidade.",
      urgente: true,
      ctaLabel: "Atualizar forma de pagamento",
    };
  }

  // 2) Fim do período de teste — app e portal.
  const emTrial =
    org.status === "TRIAL" && !!org.trialExpiresAt && org.trialExpiresAt.getTime() > agora;
  if (emTrial) {
    const dias = calcularDiasRestantes(org.trialExpiresAt);
    if (dias <= TRIAL_AVISO_DIAS) {
      const temCartao = !!org.stripeSubscriptionId;
      const diaLabel = `${dias} dia${dias !== 1 ? "s" : ""}`;
      return {
        tipo: "trial",
        titulo: "Seu período de teste está terminando",
        mensagemBanner: temCartao
          ? `Seu período de teste termina em ${diaLabel}. Depois, o plano Básico (R$ ${TRIAL_PLANO_BASICO_PRECO}/mês) será cobrado automaticamente.`
          : `Seu período de teste termina em ${diaLabel}. Assine um plano para manter o acesso.`,
        mensagemModal: temCartao
          ? `Seu período de teste termina em ${diaLabel}. Depois, o plano Básico (R$ ${TRIAL_PLANO_BASICO_PRECO}/mês) será cobrado automaticamente no cartão cadastrado.`
          : `Seu período de teste termina em ${diaLabel}. Assine um plano para manter o acesso da sua comunidade.`,
        urgente: dias <= 1,
        ctaLabel: "Gerenciar assinatura",
      };
    }
  }

  // 3) Renovação anual chegando — só no app, só plano anual ativo.
  if (
    canal === "app" &&
    org.status === "ATIVO" &&
    org.assinaturaIntervalo === "year" &&
    org.assinaturaRenovaEm
  ) {
    const dias = calcularDiasRestantes(org.assinaturaRenovaEm);
    if (dias >= 0 && dias <= RENOVACAO_AVISO_DIAS) {
      const diaLabel = `${dias} dia${dias !== 1 ? "s" : ""}`;
      return {
        tipo: "renovacao_anual",
        titulo: "Sua assinatura anual vai renovar",
        mensagemBanner: `Sua assinatura anual renova em ${diaLabel}. A cobrança no cartão cadastrado é automática.`,
        mensagemModal: `Sua assinatura anual renova em ${diaLabel}. A cobrança será feita automaticamente no cartão cadastrado. Se quiser trocar de plano, faça isso antes da renovação.`,
        urgente: false,
        ctaLabel: "Gerenciar assinatura",
      };
    }
  }

  return null;
}
