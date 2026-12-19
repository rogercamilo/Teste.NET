"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Provider de modo claro/escuro (eixo diferente da cor de marca do tenant, que é
 * tratada por [ThemeApplier]/lib/themes). Montado SÓ no grupo (app) autenticado:
 * marketing, login e portal público permanecem sempre no tema claro da marca.
 *
 * - `attribute="class"` → alterna a classe `.dark` no <html> (ver globals.css).
 * - `defaultTheme="light"` + `enableSystem={false}` → o padrão é a identidade
 *   clara desenhada; o escuro é opt-in explícito pelo botão do topbar.
 * - `nonce` → o next-themes injeta um <script> anti-flash; sob a CSP do app
 *   (`script-src 'nonce-…' 'strict-dynamic'`) ele precisa carregar o nonce do
 *   request, senão é bloqueado. O nonce chega do proxy via header `x-nonce`.
 *
 * `disableTransitionOnChange` → a troca de tema é INSTANTÂNEA (sem cross-fade de
 * cor elemento a elemento, que deixaria a tela lavada no meio do caminho). A
 * sensação de amanhecer/anoitecer vem do VÉU controlado pelo [ThemeToggle], que
 * esconde o instante da troca (ver globals.css `.theme-veil`).
 */
export function ThemeProvider({
  children,
  nonce,
}: {
  children: React.ReactNode;
  nonce?: string;
}) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
      nonce={nonce}
    >
      {children}
    </NextThemesProvider>
  );
}
