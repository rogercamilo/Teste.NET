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
 * NÃO usamos `disableTransitionOnChange` (que o next-themes aplica para matar
 * transições na troca): queremos o cross-fade de amanhecer/anoitecer. O controle
 * do quando-animar é nosso, via a classe `.theme-transition` que o [ThemeToggle]
 * adiciona ao <html> durante a troca (ver globals.css).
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
      nonce={nonce}
    >
      {children}
    </NextThemesProvider>
  );
}
