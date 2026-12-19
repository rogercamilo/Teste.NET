"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
 *
 * Transição = VÉU de amanhecer/anoitecer: uma cortina na cor do novo canvas faz
 * fade-in, o tema troca INSTANTÂNEO por baixo (imperceptível) e a cortina faz
 * fade-out. Evita o cross-fade de cor elemento a elemento, que levava texto e
 * fundo a cinzas intermediários ao mesmo tempo e "lavava" a tela. Respeita
 * "reduzir movimento" (troca seca, sem véu).
 */

// Canvas FIXOS (warm-white / warm-dark) — a cortina usa a cor do tema ALVO,
// para a nova cena "chegar"; não depende do tema atual (ver globals.css).
const CANVAS: Record<"light" | "dark", string> = {
  light: "#FBF8F4",
  dark: "#1A1108",
};

const FADE_IN = 300; // cortina sobe
const HOLD = 50; // troca acontece aqui, escondida
const FADE_OUT = 520; // cortina desce, novo tema emerge

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [veil, setVeil] = useState<{ cor: string; visivel: boolean } | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setMounted(true);
    return () => timers.current.forEach((t) => clearTimeout(t));
  }, []);

  const isDark = mounted && resolvedTheme === "dark";
  const isLight = mounted && resolvedTheme !== "dark";

  const trocarTema = (novo: "light" | "dark") => {
    if (novo === resolvedTheme) return;
    const reduz =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduz) {
      setTheme(novo);
      return;
    }

    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
    const agendar = (fn: () => void, ms: number) =>
      timers.current.push(window.setTimeout(fn, ms));

    // Monta a cortina transparente; no próximo frame ela sobe (fade-in).
    setVeil({ cor: CANVAS[novo], visivel: false });
    requestAnimationFrame(() => setVeil({ cor: CANVAS[novo], visivel: true }));

    // No pico da cortina, troca o tema (instantâneo, imperceptível)…
    agendar(() => setTheme(novo), FADE_IN + HOLD);
    // …e então desce a cortina, revelando a nova cena.
    agendar(() => setVeil((v) => (v ? { ...v, visivel: false } : v)), FADE_IN + HOLD + 20);
    agendar(() => setVeil(null), FADE_IN + HOLD + 20 + FADE_OUT);
  };

  const segmento =
    "inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

  return (
    <>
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

      {mounted &&
        veil &&
        createPortal(
          <div
            aria-hidden
            className="theme-veil"
            style={{
              backgroundColor: veil.cor,
              opacity: veil.visivel ? 1 : 0,
              // A duração acompanha a direção: sobe mais rápido que desce.
              ["--theme-veil-dur" as string]: `${veil.visivel ? FADE_IN : FADE_OUT}ms`,
            }}
          />,
          document.body,
        )}
    </>
  );
}
