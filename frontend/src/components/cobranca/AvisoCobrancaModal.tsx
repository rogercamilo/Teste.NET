"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, AlertTriangle, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AvisoCobranca } from "@/lib/aviso-cobranca";

interface AvisoCobrancaModalProps {
  aviso: AvisoCobranca;
  /** Link de ação; presente só para quem pode agir (admin). */
  manageHref?: string;
}

/** Data local no formato YYYY-MM-DD, usada como marca de "já visto hoje". */
function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Modal sutil de aviso de cobrança. Complementa o banner (sempre visível): o modal
 * garante a PERCEPÇÃO do aviso exigindo um "Entendi". Cadência: 1x/dia por TIPO de
 * aviso (localStorage por data); urgente (último dia / dunning) reaparece por sessão
 * (sessionStorage). Montado só no app/gestão — nunca no portal.
 */
export default function AvisoCobrancaModal({ aviso, manageHref }: AvisoCobrancaModalProps) {
  const [open, setOpen] = useState(false);
  const urgente = aviso.urgente;
  // Chave por tipo: dispensar o aviso de teste não suprime o de pagamento falhou.
  const storageKey = `formattio:aviso-cobranca:${aviso.tipo}`;

  // Decide a exibição no cliente (evita mismatch de hidratação com storage).
  useEffect(() => {
    try {
      if (urgente) {
        if (sessionStorage.getItem(storageKey) === "1") return;
      } else if (localStorage.getItem(storageKey) === hojeISO()) {
        return;
      }
    } catch {
      // Sem storage disponível: mostra uma vez, sem persistir.
    }
    setOpen(true);
  }, [urgente, storageKey]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) return;
    try {
      if (urgente) sessionStorage.setItem(storageKey, "1");
      else localStorage.setItem(storageKey, hojeISO());
    } catch {
      // storage indisponível — tudo bem, reaparece na próxima navegação.
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div
            className={cn(
              "flex size-10 items-center justify-center rounded-full",
              urgente
                ? "bg-destructive/10 text-destructive"
                : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
            )}
          >
            {urgente ? (
              <AlertTriangle className="size-5" aria-hidden />
            ) : (
              <Clock className="size-5" aria-hidden />
            )}
          </div>
          <DialogTitle>{aviso.titulo}</DialogTitle>
          <DialogDescription>{aviso.mensagemModal}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Entendi
          </Button>
          {aviso.ctaLabel && manageHref && (
            <Link
              href={manageHref}
              className={cn(buttonVariants({ variant: "default" }))}
              onClick={() => handleOpenChange(false)}
            >
              {aviso.ctaLabel}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
