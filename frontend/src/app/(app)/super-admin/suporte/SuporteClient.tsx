"use client";

import { useMemo, useState } from "react";
import {
  LifeBuoy, Bug, HelpCircle, Lightbulb, CircleDot, Clock, CheckCircle2, Loader2, Mail, Building2, ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Categoria = "bug" | "duvida" | "sugestao";
type Status = "aberto" | "em_andamento" | "resolvido";

export interface ChamadoAdmin {
  id: string;
  numero: number;
  nome: string;
  email: string;
  organizacao: string;
  categoria: Categoria;
  assunto: string;
  descricao: string;
  paginaOrigem: string | null;
  status: Status;
  respostaSuporte: string | null;
  respondidoEm: string | null;
  criadoEm: string;
}

const CAT_META: Record<Categoria, { label: string; icon: typeof Bug }> = {
  bug: { label: "Problema / Bug", icon: Bug },
  duvida: { label: "Dúvida", icon: HelpCircle },
  sugestao: { label: "Sugestão", icon: Lightbulb },
};
const STATUS_META: Record<Status, { label: string; icon: typeof Clock; cls: string }> = {
  aberto: { label: "Aberto", icon: CircleDot, cls: "text-warning bg-warning/10" },
  em_andamento: { label: "Em andamento", icon: Clock, cls: "text-info bg-info/10" },
  resolvido: { label: "Resolvido", icon: CheckCircle2, cls: "text-success bg-success/10" },
};
const STATUS_ORDER: Status[] = ["aberto", "em_andamento", "resolvido"];
const protocolo = (n: number) => `#${String(n).padStart(6, "0")}`;

export function SuporteClient({ chamadosIniciais }: { chamadosIniciais: ChamadoAdmin[] }) {
  const [chamados, setChamados] = useState(chamadosIniciais);
  const [filtro, setFiltro] = useState<Status | "todos">("aberto");
  const [selId, setSelId] = useState<string | null>(chamadosIniciais[0]?.id ?? null);

  const lista = useMemo(
    () => (filtro === "todos" ? chamados : chamados.filter((c) => c.status === filtro)),
    [chamados, filtro],
  );
  const sel = chamados.find((c) => c.id === selId) ?? null;
  const abertos = chamados.filter((c) => c.status === "aberto").length;

  function aplicar(id: string, patch: Partial<ChamadoAdmin>) {
    setChamados((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <header className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <LifeBuoy className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-title font-semibold tracking-tight">Suporte</h1>
          <p className="text-sm text-muted-foreground">
            Chamados abertos pelos usuários via Mira IA — {abertos} em aberto.
          </p>
        </div>
      </header>

      {/* Filtro */}
      <div className="flex flex-wrap gap-1.5">
        {(["todos", ...STATUS_ORDER] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFiltro(f)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition",
              filtro === f ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted/50",
            )}
          >
            {f === "todos" ? "Todos" : STATUS_META[f].label}
          </button>
        ))}
      </div>

      {chamados.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
          Nenhum chamado por aqui ainda.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          {/* Lista */}
          <ul className="space-y-2">
            {lista.map((c) => {
              const sm = STATUS_META[c.status];
              const cm = CAT_META[c.categoria];
              const CIcon = cm.icon;
              const SIcon = sm.icon;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelId(c.id)}
                    className={cn(
                      "w-full rounded-xl border p-3 text-left transition",
                      selId === c.id ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted/40",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="font-mono">{protocolo(c.numero)}</span>
                        <span className="opacity-50">·</span>
                        <CIcon className="h-3.5 w-3.5" aria-hidden /> {cm.label}
                      </span>
                      <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", sm.cls)}>
                        <SIcon className="h-3 w-3" aria-hidden /> {sm.label}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm font-medium text-foreground">{c.assunto}</p>
                    <p className="truncate text-xs text-muted-foreground">{c.organizacao}</p>
                  </button>
                </li>
              );
            })}
            {lista.length === 0 && <li className="p-3 text-sm text-muted-foreground">Nada neste filtro.</li>}
          </ul>

          {/* Detalhe */}
          {sel ? <Detalhe key={sel.id} chamado={sel} onAplicar={aplicar} /> : (
            <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground shadow-sm">
              Selecione um chamado.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Detalhe({ chamado, onAplicar }: { chamado: ChamadoAdmin; onAplicar: (id: string, patch: Partial<ChamadoAdmin>) => void }) {
  const [status, setStatus] = useState<Status>(chamado.status);
  const [resposta, setResposta] = useState(chamado.respostaSuporte ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const cm = CAT_META[chamado.categoria];
  const CIcon = cm.icon;

  async function salvar() {
    setSalvando(true);
    setErro(null);
    try {
      const r = await fetch(`/api/super-admin/suporte/${chamado.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, respostaSuporte: resposta }),
      });
      if (!r.ok) throw new Error("falha");
      onAplicar(chamado.id, {
        status,
        respostaSuporte: resposta.trim() || null,
        respondidoEm: resposta.trim() ? new Date().toISOString() : chamado.respondidoEm,
      });
    } catch {
      setErro("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div>
        <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono font-semibold text-foreground">
            {protocolo(chamado.numero)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CIcon className="h-3.5 w-3.5" aria-hidden /> {cm.label}
          </span>
        </span>
        <h2 className="mt-1 text-base font-semibold text-foreground">{chamado.assunto}</h2>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5" aria-hidden /> {chamado.organizacao}</span>
          <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" aria-hidden /> {chamado.nome} ({chamado.email})</span>
          <span>{new Date(chamado.criadoEm).toLocaleString("pt-BR")}</span>
        </div>
      </div>

      <div className="rounded-lg bg-muted/40 p-3 text-sm text-foreground whitespace-pre-line">{chamado.descricao}</div>

      {chamado.paginaOrigem && (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Origem: {chamado.paginaOrigem}
        </p>
      )}

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted-foreground">Status</label>
        <div className="flex flex-wrap gap-1.5">
          {STATUS_ORDER.map((s) => {
            const sm = STATUS_META[s];
            const SIcon = sm.icon;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                  status === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted/50",
                )}
              >
                <SIcon className="h-3.5 w-3.5" aria-hidden /> {sm.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="resposta" className="text-xs font-medium text-muted-foreground">Resposta ao usuário</label>
        <textarea
          id="resposta"
          value={resposta}
          onChange={(e) => setResposta(e.target.value)}
          rows={4}
          placeholder="Escreva a resposta que o usuário verá na página da Mira…"
          className="w-full resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {erro && <p className="text-xs text-destructive">{erro}</p>}

      <button
        type="button"
        onClick={salvar}
        disabled={salvando}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
      >
        {salvando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
        Salvar
      </button>
    </div>
  );
}
