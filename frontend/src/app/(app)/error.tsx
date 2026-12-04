"use client";

// Error boundary do grupo autenticado (app). Diferente do global-error (que só
// dispara quando o PRÓPRIO root layout falha e substitui a página inteira), este
// renderiza DENTRO do shell — a sidebar e a topbar permanecem, e só a área de
// conteúdo mostra a falha. Assim um Server Component de página que quebra degrada
// graciosamente em vez de derrubar o app todo. Captura no Sentry para o erro não
// ficar invisível.
import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, Home } from "lucide-react";
import * as Sentry from "@sentry/nextjs";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
          <AlertCircle className="h-7 w-7 text-primary" aria-hidden="true" />
        </div>
        {/* Cor nunca sozinha: o estado de erro vem com ícone + palavra. */}
        <p className="text-sm font-semibold text-primary">Erro inesperado</p>
        <h1 className="mt-2 text-xl font-bold text-foreground">Algo deu errado nesta página</h1>
        <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
          Encontramos um erro ao carregar este conteúdo e nossa equipe já foi
          notificada automaticamente. Você pode tentar novamente ou voltar ao início.
        </p>
        {error.digest && (
          <p className="mt-2 text-xs text-muted-foreground/70">Código do erro: {error.digest}</p>
        )}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Tentar novamente
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Ir para o início
          </Link>
        </div>
      </div>
    </div>
  );
}
