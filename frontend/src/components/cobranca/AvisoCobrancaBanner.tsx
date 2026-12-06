import Link from "next/link";
import { Clock, AlertTriangle, ArrowRight } from "lucide-react";
import type { AvisoCobranca } from "@/lib/aviso-cobranca";

interface AvisoCobrancaBannerProps {
  aviso: AvisoCobranca;
  /** Link de ação; quando ausente, o banner é apenas informativo (ex.: portal, não-admin). */
  manageHref?: string;
}

/**
 * Faixa de aviso de cobrança (fim de teste, pagamento falhou, renovação). Visível
 * a todos os perfis onde é montada. Cor + ícone + palavra (acessibilidade): nunca
 * depende só da cor.
 */
export default function AvisoCobrancaBanner({ aviso, manageHref }: AvisoCobrancaBannerProps) {
  const Icone = aviso.urgente ? AlertTriangle : Clock;

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-4 py-2 text-xs sm:text-sm border-b ${
        aviso.urgente
          ? "bg-destructive/10 border-destructive/20 text-destructive"
          : "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/20 dark:border-amber-500/20 dark:text-amber-300"
      }`}
    >
      <Icone className="h-4 w-4 shrink-0" aria-hidden />
      <span className="font-medium">{aviso.mensagemBanner}</span>
      {aviso.ctaLabel && manageHref && (
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 hover:no-underline"
        >
          {aviso.ctaLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}
