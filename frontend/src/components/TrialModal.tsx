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
import { TRIAL_PLANO_BASICO_PRECO } from "@/lib/trial";

interface TrialModalProps {
  diasRestantes: number;
  /** true = assinatura de teste (vira Básico pago automaticamente). false = teste legado sem cartão. */
  temAssinaturaTeste: boolean;
  /** Link de gestão do plano; presente só para quem pode gerir (admin). */
  manageHref?: string;
}

const STORAGE_KEY = "formattio:trial-modal-visto";

/** Data local no formato YYYY-MM-DD, usada como marca de "já visto hoje". */
function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Modal sutil de fim de período de teste. Complementa o TrialBanner (que fica
 * sempre visível): o modal garante a PERCEPÇÃO do aviso exigindo um "Entendi".
 * Cadência: 1x/dia (localStorage por data); no último dia (<=1) reaparece a cada
 * sessão (sessionStorage). Montado só no app/gestão — nunca no portal.
 */
export default function TrialModal({ diasRestantes, temAssinaturaTeste, manageHref }: TrialModalProps) {
  const [open, setOpen] = useState(false);
  const urgente = diasRestantes <= 1;

  // Decide a exibição no cliente (evita mismatch de hidratação com storage).
  useEffect(() => {
    try {
      if (urgente) {
        if (sessionStorage.getItem(STORAGE_KEY) === "1") return;
      } else if (localStorage.getItem(STORAGE_KEY) === hojeISO()) {
        return;
      }
    } catch {
      // Sem storage disponível: mostra uma vez, sem persistir.
    }
    setOpen(true);
  }, [urgente]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) return;
    try {
      if (urgente) sessionStorage.setItem(STORAGE_KEY, "1");
      else localStorage.setItem(STORAGE_KEY, hojeISO());
    } catch {
      // storage indisponível — tudo bem, reaparece na próxima navegação.
    }
  }

  const diaLabel = `${diasRestantes} dia${diasRestantes !== 1 ? "s" : ""}`;
  const mensagem = temAssinaturaTeste
    ? `Seu período de teste termina em ${diaLabel}. Depois, o plano Básico (R$ ${TRIAL_PLANO_BASICO_PRECO}/mês) será cobrado automaticamente no cartão cadastrado.`
    : `Seu período de teste termina em ${diaLabel}. Assine um plano para manter o acesso da sua comunidade.`;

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
          <DialogTitle>Seu período de teste está terminando</DialogTitle>
          <DialogDescription>{mensagem}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Entendi
          </Button>
          {manageHref && (
            <Link
              href={manageHref}
              className={cn(buttonVariants({ variant: "default" }))}
              onClick={() => handleOpenChange(false)}
            >
              Gerenciar assinatura
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
