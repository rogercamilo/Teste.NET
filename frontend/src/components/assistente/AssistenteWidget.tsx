"use client";

/**
 * Mira IA — widget flutuante (casca). A conversa em si vive em `MiraChat` (também
 * usado pela página própria /mira). Abre pelo botão flutuante ou pelo evento
 * global "abrir-assistente" (menu de Ajuda). Persona apresentada honestamente
 * como guia baseada no manual (não "IA" generativa nesta fase).
 */
import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { MiraChat } from "@/components/assistente/MiraChat";

export function AssistenteWidget() {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("abrir-assistente", abrir);
    return () => window.removeEventListener("abrir-assistente", abrir);
  }, []);

  return (
    <>
      {!aberto && (
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label="Abrir a Mira, assistente de ajuda"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Sparkles className="h-5 w-5" aria-hidden />
          <span className="hidden sm:inline">Falar com a Mira</span>
        </button>
      )}

      {aberto && (
        <div
          role="dialog"
          aria-label="Mira IA — assistente de ajuda"
          className="fixed bottom-5 right-5 z-50 flex h-[min(70vh,560px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl animate-in-fast"
        >
          <div className="flex items-center gap-3 border-b border-border bg-primary/5 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Mira IA</p>
              <p className="text-xs text-muted-foreground">Sua guia na Formattio</p>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar a Mira"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="h-4.5 w-4.5" aria-hidden />
            </button>
          </div>

          <div className="min-h-0 flex-1">
            <MiraChat variant="widget" onNavegar={() => setAberto(false)} />
          </div>
        </div>
      )}
    </>
  );
}
