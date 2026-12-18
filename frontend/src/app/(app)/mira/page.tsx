"use client";

/**
 * Página própria da Mira IA. Duas frentes:
 *  1. CHAT de assistência (reusa `MiraChat`, o mesmo do widget flutuante);
 *  2. SUPORTE: abrir um chamado quando o usuário acha que encontrou um problema/
 *     bug ou tem dúvida que o assistente não resolveu, e acompanhar seus chamados.
 * Os chamados são geridos na área de Suporte do super-admin.
 */
import { useEffect, useRef, useState } from "react";
import {
  Sparkles, LifeBuoy, Bug, HelpCircle, Lightbulb, Send, Loader2,
  CheckCircle2, Clock, CircleDot, MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MiraChat } from "@/components/assistente/MiraChat";

type Categoria = "bug" | "duvida" | "sugestao";
type Status = "aberto" | "em_andamento" | "resolvido";
interface Chamado {
  id: string;
  numero: number;
  categoria: Categoria;
  assunto: string;
  status: Status;
  respostaSuporte: string | null;
  respondidoEm: string | null;
  criadoEm: string;
}

const protocolo = (n: number) => `#${String(n).padStart(6, "0")}`;

const CATS: { v: Categoria; label: string; icon: typeof Bug }[] = [
  { v: "bug", label: "Problema / Bug", icon: Bug },
  { v: "duvida", label: "Dúvida", icon: HelpCircle },
  { v: "sugestao", label: "Sugestão", icon: Lightbulb },
];

const STATUS_META: Record<Status, { label: string; icon: typeof Clock; cls: string }> = {
  aberto: { label: "Aberto", icon: CircleDot, cls: "text-warning bg-warning/10" },
  em_andamento: { label: "Em andamento", icon: Clock, cls: "text-info bg-info/10" },
  resolvido: { label: "Resolvido", icon: CheckCircle2, cls: "text-success bg-success/10" },
};

export default function MiraPage() {
  const chamadoRef = useRef<HTMLDivElement>(null);

  // Lê ?chamado=1 via window (evita exigência de Suspense do useSearchParams no
  // build) para rolar até o formulário de chamado quando vindo do fallback da Mira.
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("chamado")) {
      chamadoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-title font-semibold tracking-tight">Mira IA</h1>
          <p className="text-sm text-muted-foreground">
            Sua guia na Formattio — tire dúvidas e, se achar um problema, abra um chamado.
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* Chat */}
        <div className="flex h-[min(72vh,640px)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Sparkles className="h-4.5 w-4.5 text-primary" aria-hidden />
            <p className="text-sm font-semibold text-foreground">Converse com a Mira</p>
          </div>
          <div className="min-h-0 flex-1">
            <MiraChat variant="pagina" />
          </div>
        </div>

        {/* Suporte */}
        <div ref={chamadoRef} className="space-y-4">
          <SuporteChamado />
          <MeusChamados />
        </div>
      </div>
    </div>
  );
}

function SuporteChamado() {
  const [categoria, setCategoria] = useState<Categoria>("duvida");
  const [assunto, setAssunto] = useState("");
  const [descricao, setDescricao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [numero, setNumero] = useState<number | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!assunto.trim() || !descricao.trim() || enviando) return;
    setEnviando(true);
    setErro(null);
    try {
      const paginaOrigem = typeof document !== "undefined" ? document.referrer : "";
      const r = await fetch("/api/suporte/chamados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoria, assunto, descricao, paginaOrigem }),
      });
      if (!r.ok) throw new Error("falha");
      const data = await r.json();
      setNumero(typeof data.numero === "number" ? data.numero : null);
      setAssunto("");
      setDescricao("");
      setCategoria("duvida");
      window.dispatchEvent(new CustomEvent("chamado-criado"));
    } catch {
      setErro("Não foi possível abrir o chamado. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  if (numero !== null) {
    return (
      <div className="rounded-2xl border border-success/30 bg-success/10 p-5 text-sm">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold text-foreground">Chamado aberto!</p>
            <p className="mt-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-success/40 bg-background px-2.5 py-1 font-mono text-sm font-semibold text-foreground">
                Protocolo {protocolo(numero)}
              </span>
            </p>
            <p className="mt-2 text-muted-foreground">
              Guarde este número. O suporte da Formattio vai analisar e responder — você é avisado e
              acompanha o status aqui embaixo.
            </p>
            <button
              type="button"
              onClick={() => setNumero(null)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
            >
              Abrir outro chamado
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center gap-2">
        <LifeBuoy className="h-4.5 w-4.5 text-primary" aria-hidden />
        <p className="text-sm font-semibold text-foreground">Abrir um chamado</p>
      </div>
      <p className="text-xs text-muted-foreground">
        Achou um problema ou a Mira não resolveu? Conte para o suporte da Formattio.
      </p>

      <div className="grid grid-cols-3 gap-1.5">
        {CATS.map(({ v, label, icon: Icon }) => (
          <button
            key={v}
            type="button"
            onClick={() => setCategoria(v)}
            aria-pressed={categoria === v}
            className={cn(
              "flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-medium transition",
              categoria === v
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-muted/50",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      <div className="space-y-1">
        <label htmlFor="assunto" className="text-xs font-medium text-muted-foreground">Assunto</label>
        <input
          id="assunto"
          value={assunto}
          onChange={(e) => setAssunto(e.target.value)}
          maxLength={140}
          placeholder="Resuma em uma frase"
          className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="descricao" className="text-xs font-medium text-muted-foreground">Descrição</label>
        <textarea
          id="descricao"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          maxLength={4000}
          rows={5}
          placeholder="O que aconteceu? Se for um erro, descreva o passo a passo."
          className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {erro && (
        <p className="text-xs text-destructive">{erro}</p>
      )}

      <button
        type="submit"
        disabled={!assunto.trim() || !descricao.trim() || enviando}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
      >
        {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
        Enviar chamado
      </button>
    </form>
  );
}

function MeusChamados() {
  const [chamados, setChamados] = useState<Chamado[] | null>(null);

  async function carregar() {
    try {
      const r = await fetch("/api/suporte/chamados");
      if (!r.ok) return setChamados([]);
      const data = await r.json();
      setChamados(data.chamados ?? []);
    } catch {
      setChamados([]);
    }
  }

  useEffect(() => {
    carregar();
    const h = () => carregar();
    window.addEventListener("chamado-criado", h);
    return () => window.removeEventListener("chamado-criado", h);
  }, []);

  if (chamados === null) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground shadow-sm">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando seus chamados…
      </div>
    );
  }
  if (chamados.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <MessageSquare className="h-4.5 w-4.5 text-primary" aria-hidden />
        <p className="text-sm font-semibold text-foreground">Meus chamados</p>
      </div>
      <ul className="space-y-2.5">
        {chamados.map((c) => {
          const sm = STATUS_META[c.status];
          const Icon = sm.icon;
          return (
            <li key={c.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] text-muted-foreground">{protocolo(c.numero)}</p>
                  <p className="truncate text-sm font-medium text-foreground">{c.assunto}</p>
                </div>
                <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", sm.cls)}>
                  <Icon className="h-3 w-3" aria-hidden />
                  {sm.label}
                </span>
              </div>
              {c.respostaSuporte && (
                <div className="mt-2 rounded-md bg-muted/50 p-2.5 text-xs text-foreground">
                  <span className="font-medium text-muted-foreground">Resposta do suporte:</span>
                  <p className="mt-0.5 whitespace-pre-line">{c.respostaSuporte}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
