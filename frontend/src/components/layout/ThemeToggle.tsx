"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

/**
 * Alternador claro/escuro do topbar. Ícone-only (sol/lua, padrão universal) com
 * aria-label + title para leitores de tela e tooltip nativo. Enquanto não
 * montado, renderiza um placeholder do mesmo tamanho para evitar mismatch de
 * hidratação (o tema real só é conhecido no cliente).
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = resolvedTheme === "dark";
  const proximo = isDark ? "claro" : "escuro";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={mounted ? `Ativar tema ${proximo}` : "Alternar tema"}
      title={mounted ? `Ativar tema ${proximo}` : "Alternar tema"}
      className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {mounted && isDark ? (
        <Sun className="h-5 w-5" />
      ) : (
        <Moon className="h-5 w-5" />
      )}
    </button>
  );
}
