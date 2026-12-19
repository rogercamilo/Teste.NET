"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

/**
 * Alternador claro/escuro do topbar — segmented control (pílula com sol e lua
 * lado a lado). Mostrar as duas opções deixa o objetivo do botão óbvio para
 * quem tem letramento digital intermediário, em vez do ícone-único que exige
 * supor o estado atual. O modo ativo acende com a metáfora natural: sol dourado
 * (dia) e lua azul (noite) — tokens dedicados, não o clay (reservado a ação).
 * Enquanto não montado, nenhum segmento fica ativo — o tema real só é conhecido
 * no cliente, evitando mismatch de hidratação.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";
  const isLight = mounted && resolvedTheme !== "dark";

  /**
   * Troca o tema acionando o cross-fade de amanhecer/anoitecer: marca o <html>
   * com `.theme-transition` por ~750ms (um pouco além dos 700ms da transição em
   * globals.css) para que só a TROCA anime, e então alterna o tema. Pula o efeito
   * quando o usuário pediu "reduzir movimento".
   */
  const trocarTema = (novo: "light" | "dark") => {
    if (novo !== resolvedTheme && typeof document !== "undefined") {
      const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduz) {
        const html = document.documentElement;
        html.classList.add("theme-transition");
        window.setTimeout(() => html.classList.remove("theme-transition"), 750);
      }
    }
    setTheme(novo);
  };

  const segmento =
    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

  return (
    <div
      role="group"
      aria-label="Alternar entre tema claro e escuro"
      className="inline-flex items-center gap-0.5 rounded-full bg-muted p-0.5"
    >
      <button
        type="button"
        onClick={() => trocarTema("light")}
        aria-label="Ativar tema claro"
        aria-pressed={isLight}
        title="Tema claro"
        className={cn(
          segmento,
          isLight
            ? "bg-sun text-sun-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Sun className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => trocarTema("dark")}
        aria-label="Ativar tema escuro"
        aria-pressed={isDark}
        title="Tema escuro"
        className={cn(
          segmento,
          isDark
            ? "bg-info text-info-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Moon className="h-4 w-4" />
      </button>
    </div>
  );
}
