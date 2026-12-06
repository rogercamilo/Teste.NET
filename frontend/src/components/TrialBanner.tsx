import Link from "next/link";
import { Clock, ArrowRight } from "lucide-react";
import { TRIAL_PLANO_BASICO_PRECO } from "@/lib/trial";

interface TrialBannerProps {
  diasRestantes: number;
  /** true = assinatura de teste (vira Básico pago automaticamente). false = teste legado sem cartão. */
  temAssinaturaTeste: boolean;
  /** Link de gestão do plano; quando ausente, o banner é apenas informativo (ex.: portal). */
  manageHref?: string;
}

/**
 * Faixa de aviso de fim do período de teste. Visível a todos os perfis (app e
 * portal). Cor + ícone + palavra (acessibilidade): nunca depende só da cor.
 */
export default function TrialBanner({ diasRestantes, temAssinaturaTeste, manageHref }: TrialBannerProps) {
  const diaLabel = `${diasRestantes} dia${diasRestantes !== 1 ? "s" : ""}`;
  const urgente = diasRestantes <= 1;

  const mensagem = temAssinaturaTeste
    ? `Seu período de teste termina em ${diaLabel}. Depois, o plano Básico (R$ ${TRIAL_PLANO_BASICO_PRECO}/mês) será cobrado automaticamente.`
    : `Seu período de teste termina em ${diaLabel}. Assine um plano para manter o acesso.`;

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 text-xs sm:text-sm border-b ${
        urgente
          ? "bg-destructive/10 border-destructive/20 text-destructive"
          : "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/20 dark:border-amber-500/20 dark:text-amber-300"
      }`}
    >
      <Clock className="h-4 w-4 shrink-0" aria-hidden />
      <span className="font-medium">{mensagem}</span>
      {manageHref && (
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:no-underline"
        >
          Gerenciar assinatura
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
