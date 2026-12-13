"use client";

import { SessionProvider } from "next-auth/react";

/**
 * Layout mínimo e isolado para o enrolamento OBRIGATÓRIO de MFA. Fora do grupo
 * (app) de propósito: não mostra a sidebar (a pessoa está bloqueada até concluir)
 * e vale também para o super_admin (que não entra em páginas de tenant). Traz o
 * próprio SessionProvider porque o cliente precisa de useSession().update() para
 * liberar o gate assim que o MFA é ativado.
 */
export default function SegurancaLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        {children}
      </div>
    </SessionProvider>
  );
}
