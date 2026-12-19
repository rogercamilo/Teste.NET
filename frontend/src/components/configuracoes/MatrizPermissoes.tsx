"use client";

import { useState } from "react";
import { ShieldCheck, SlidersHorizontal, Eye, Minus, Info, type LucideIcon } from "lucide-react";
import { useTermos } from "@/lib/data-store";
import { cn } from "@/lib/utils";
import {
  MATRIZ_PERMISSOES,
  PERFIS_COLUNAS,
  NIVEL_META,
  NIVEIS_ORDENADOS,
  type NivelAcesso,
  type PerfilColuna,
  type FeaturePermissao,
} from "@/lib/permissoes-matriz";

const NIVEL_ICON: Record<NivelAcesso, LucideIcon> = {
  gerir: ShieldCheck,
  operar: SlidersHorizontal,
  ver: Eye,
  nenhum: Minus,
};

/** Rótulo da feature com o termo do tenant aplicado (ex.: "Moradas" → termo configurado). */
function featureLabel(f: FeaturePermissao, termos: ReturnType<typeof useTermos>): string {
  if (!f.termo) return f.nome;
  if (f.termo === "grupoFormacao") return `${termos.grupoFormacao}s`;
  if (f.termo === "formando") return `${termos.formando}s`;
  return f.nome; // formacaoEspecifica usa o nome base (verbatim)
}

/** Chip de nível — cor NUNCA sozinha: ícone + palavra + cor. */
function NivelChip({ nivel }: { nivel: NivelAcesso }) {
  const Icon = NIVEL_ICON[nivel];
  const meta = NIVEL_META[nivel];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap",
        meta.badge,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {meta.label}
    </span>
  );
}

function Legenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border/60 bg-muted/30 p-3">
      {NIVEIS_ORDENADOS.map((n) => (
        <div key={n} className="flex items-center gap-2">
          <NivelChip nivel={n} />
          <span className="text-xs text-muted-foreground">{NIVEL_META[n].descricao}</span>
        </div>
      ))}
    </div>
  );
}

export default function MatrizPermissoes() {
  const termos = useTermos();
  const [perfilMobile, setPerfilMobile] = useState<PerfilColuna>("administrador");

  return (
    <div className="space-y-4">
      <Legenda />

      {/* ── Desktop: matriz completa (1ª coluna fixa) ───────────────────────── */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="sticky left-0 z-10 bg-muted/40 px-4 py-3 text-left font-semibold text-foreground">
                Funcionalidade
              </th>
              {PERFIS_COLUNAS.map((p) => (
                <th key={p.key} className="px-3 py-3 text-center font-semibold text-foreground whitespace-nowrap">
                  {p.curto}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MATRIZ_PERMISSOES.map((mod) => (
              <ModuloRows key={mod.modulo} modulo={mod.modulo} features={mod.features} termos={termos} />
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Mobile: um perfil por vez (seletor + lista por módulo) ───────────── */}
      <div className="md:hidden space-y-4">
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">Ver permissões do perfil</p>
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1" role="group" aria-label="Escolher perfil">
            {PERFIS_COLUNAS.map((p) => {
              const ativo = p.key === perfilMobile;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setPerfilMobile(p.key)}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-2 text-sm font-medium transition-colors",
                    ativo
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-accent",
                  )}
                >
                  {p.curto}
                </button>
              );
            })}
          </div>
        </div>

        {MATRIZ_PERMISSOES.map((mod) => (
          <div key={mod.modulo} className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{mod.modulo}</h3>
            <div className="overflow-hidden rounded-xl border border-border divide-y divide-border">
              {mod.features.map((f) => (
                <div key={f.nome} className="flex items-start justify-between gap-3 bg-card px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{featureLabel(f, termos)}</p>
                    {f.nota && <p className="text-xs text-muted-foreground">{f.nota}</p>}
                  </div>
                  <NivelChip nivel={f.niveis[perfilMobile]} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden />
        <span>
          Visão informativa das permissões por perfil. O acesso real é controlado pelo sistema; itens marcados como
          “Requer módulo” dependem do módulo estar ativo na sua comunidade.
        </span>
      </p>
    </div>
  );
}

function ModuloRows({
  modulo,
  features,
  termos,
}: {
  modulo: string;
  features: FeaturePermissao[];
  termos: ReturnType<typeof useTermos>;
}) {
  return (
    <>
      <tr className="border-b border-border bg-muted/20">
        <td
          colSpan={1 + PERFIS_COLUNAS.length}
          className="sticky left-0 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {modulo}
        </td>
      </tr>
      {features.map((f) => (
        <tr key={f.nome} className="group border-b border-border/60 last:border-0">
          <td className="sticky left-0 z-10 bg-card px-4 py-2.5 align-top transition-colors group-hover:bg-muted">
            <span className="font-medium text-foreground">{featureLabel(f, termos)}</span>
            {f.nota && <span className="block text-xs text-muted-foreground">{f.nota}</span>}
          </td>
          {PERFIS_COLUNAS.map((p) => (
            <td key={p.key} className="px-3 py-2.5 text-center transition-colors group-hover:bg-muted">
              <NivelChip nivel={f.niveis[p.key]} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
