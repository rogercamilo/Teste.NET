"use client";

/**
 * Caminho formativo — grafo SVG (cards em foreignObject/HTML) do fluxo
 * ETAPA → GRADE (ativa/inativa) → GRUPO, com arestas curvas: o vínculo grade→grupo
 * é sólido (clay); grupos SEM grade ligam por tracejado ANIMADO (sensação de
 * movimento, classe .aresta-fluxo em globals.css). Painel lateral dá detalhe e, para
 * FG/FP (editavel), permite relacionar a grade a vários grupos (e vice-versa).
 *
 * CSP: SVG autoral (sem <style> injetado); animação vem de globals.css (folha
 * nonce'd), estilos inline são permitidos (style-src unsafe-inline).
 */
import { useMemo, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent, type WheelEvent as RWheelEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Network, Milestone, Layers, Users, CheckCircle2, XCircle, AlertTriangle,
  Pencil, Eye, Loader2, Link2, Plus, Minus, RotateCcw,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { GrafoCaminho, GrafoNode, GrafoKind } from "@/lib/caminho-formativo";

interface Props {
  data: GrafoCaminho;
  editavel: boolean;
}

// Dimensões dos cards por tipo (ajustadas para caber o rótulo com folga).
const DIM: Record<GrafoKind, { w: number; h: number }> = {
  etapa: { w: 206, h: 60 },
  grade: { w: 224, h: 60 },
  grupo: { w: 208, h: 60 },
};
const PAD = 28;

export function CaminhoFormativoPanel({ data, editavel }: Props) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const pan = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const byId = useMemo(() => {
    const m = new Map<string, GrafoNode>();
    for (const n of data.nodes) m.set(n.id, n);
    return m;
  }, [data.nodes]);

  const contagem = useMemo(() => {
    let etapas = 0, gAtivas = 0, gInativas = 0, grpVinc = 0, grpSem = 0;
    for (const n of data.nodes) {
      if (n.kind === "etapa") etapas++;
      else if (n.kind === "grade") (n.ativo ? gAtivas++ : gInativas++);
      else if (n.kind === "grupo") (n.vinculado ? grpVinc++ : grpSem++);
    }
    return { etapas, gAtivas, gInativas, grpVinc, grpSem };
  }, [data.nodes]);

  // Caixa envolvente (viewBox) a partir das coordenadas do motor.
  const box = useMemo(() => {
    if (data.nodes.length === 0) return { x: 0, y: 0, w: 100, h: 100 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of data.nodes) {
      const d = DIM[n.kind];
      minX = Math.min(minX, n.x - d.w / 2); maxX = Math.max(maxX, n.x + d.w / 2);
      minY = Math.min(minY, n.y - d.h / 2); maxY = Math.max(maxY, n.y + d.h / 2);
    }
    return { x: minX - PAD, y: minY - PAD, w: maxX - minX + PAD * 2, h: maxY - minY + PAD * 2 };
  }, [data.nodes]);

  const alturaFrame = Math.min(560, Math.max(320, Math.round(box.h * 0.6)));

  async function vincular(grupoId: string, gradeId: string | null) {
    setSaving(grupoId); setErro(null);
    try {
      const r = await fetch(`/api/grupos-formacao/${grupoId}/grade`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gradeId }),
      });
      if (!r.ok) { setErro("Não foi possível salvar o vínculo. Tente novamente."); setSaving(null); return; }
      setSaving(null); router.refresh();
    } catch {
      setErro("Falha de conexão ao salvar. Tente novamente."); setSaving(null);
    }
  }

  // ── Pan & zoom ───────────────────────────────────────────────────────────────
  function onWheel(e: RWheelEvent) {
    const k = Math.min(2.6, Math.max(0.45, view.k * (e.deltaY < 0 ? 1.12 : 0.89)));
    setView((v) => ({ ...v, k }));
  }
  function onPanStart(e: RPointerEvent) {
    pan.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  function onPanMove(e: RPointerEvent) {
    if (!pan.current) return;
    setView((v) => ({ ...v, x: pan.current!.vx + (e.clientX - pan.current!.x), y: pan.current!.vy + (e.clientY - pan.current!.y) }));
  }
  function onPanEnd() { pan.current = null; }
  const zoom = (f: number) => setView((v) => ({ ...v, k: Math.min(2.6, Math.max(0.45, v.k * f)) }));

  const selected = selectedId ? byId.get(selectedId) ?? null : null;

  // ── Estado vazio ───────────────────────────────────────────────────────────
  if (data.vazio) {
    return (
      <Card className="border-0 shadow-sm" data-testid="caminho-formativo">
        <CardContent className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
            <Network className="h-7 w-7 text-muted-foreground/60" />
          </div>
          <h2 className="mb-1 text-base font-semibold text-foreground">Caminho formativo vazio</h2>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            Ainda não há grades formativas nem grupos com nível definido. Cadastre uma grade e um grupo para enxergar o fluxo aqui.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-0 shadow-sm" data-testid="caminho-formativo">
      <CardContent className="p-0">
        {/* Cabeçalho */}
        <div className="flex flex-col gap-1 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <Network className="h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0">
              <h2 className="text-heading text-foreground">Caminho formativo</h2>
              <p className="text-sm text-muted-foreground">Etapas, grades e grupos da jornada vocacional</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
              <button type="button" aria-label="Diminuir zoom" onClick={() => zoom(0.85)} className="rounded p-1.5 text-muted-foreground hover:bg-muted"><Minus className="h-4 w-4" /></button>
              <button type="button" aria-label="Aumentar zoom" onClick={() => zoom(1.18)} className="rounded p-1.5 text-muted-foreground hover:bg-muted"><Plus className="h-4 w-4" /></button>
              <button type="button" aria-label="Reposicionar" onClick={() => setView({ x: 0, y: 0, k: 1 })} className="rounded p-1.5 text-muted-foreground hover:bg-muted"><RotateCcw className="h-4 w-4" /></button>
            </div>
            <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", editavel ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
              {editavel ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {editavel ? "Edição" : "Somente leitura"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_330px]">
          {/* Grafo */}
          <div className="min-w-0 border-b border-border lg:border-b-0 lg:border-r">
            <div className="m-3 overflow-hidden rounded-xl border border-border bg-muted/20" style={{ height: alturaFrame }}>
              <svg
                width="100%" height="100%"
                viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
                preserveAspectRatio="xMidYMid meet"
                onWheel={onWheel}
                style={{ touchAction: "none", cursor: pan.current ? "grabbing" : "grab" }}
                role="img"
                aria-label="Grafo do caminho formativo: etapas, grades (ativas e inativas) e grupos, com vínculos."
              >
                <defs>
                  <marker id="seta-clay" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0 0 L10 5 L0 10 z" style={{ fill: "var(--primary)" }} />
                  </marker>
                </defs>

                <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                  {/* superfície de pan */}
                  <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="transparent"
                    onPointerDown={onPanStart} onPointerMove={onPanMove} onPointerUp={onPanEnd} onPointerCancel={onPanEnd} />

                  {/* arestas */}
                  {data.links.map((l, i) => {
                    const s = byId.get(l.source); const t = byId.get(l.target);
                    if (!s || !t) return null;
                    // Espinha vertical entre etapas (sequência do caminho, cima→baixo).
                    if (l.tipo === "etapa-sequencia") {
                      const y1 = s.y + DIM[s.kind].h / 2;
                      const y2 = t.y - DIM[t.kind].h / 2;
                      return <path key={i} d={`M ${s.x} ${y1} L ${t.x} ${y2}`} fill="none" strokeWidth={2.8} markerEnd="url(#seta-clay)" style={{ stroke: "var(--primary)" }} />;
                    }
                    const sx = s.x + DIM[s.kind].w / 2, sy = s.y;
                    const tx = t.x - DIM[t.kind].w / 2, ty = t.y;
                    const mx = sx + (tx - sx) * 0.5;
                    const d = `M ${sx} ${sy} C ${mx} ${sy} ${mx} ${ty} ${tx} ${ty}`;
                    if (l.tipo === "grade-grupo") {
                      return <path key={i} d={d} fill="none" strokeWidth={2.4} markerEnd="url(#seta-clay)" style={{ stroke: "var(--primary)" }} />;
                    }
                    if (l.tipo === "etapa-grupo") {
                      return <path key={i} d={d} fill="none" strokeWidth={2.2} className="aresta-fluxo" style={{ stroke: "var(--muted-foreground)", opacity: 0.7 }} />;
                    }
                    return <path key={i} d={d} fill="none" strokeWidth={1.4} style={{ stroke: "var(--border)" }} />;
                  })}

                  {/* cards */}
                  {data.nodes.map((n) => {
                    const d = DIM[n.kind];
                    return (
                      <foreignObject key={n.id} x={n.x - d.w / 2} y={n.y - d.h / 2} width={d.w} height={d.h} style={{ overflow: "visible" }}>
                        <NodeCard node={n} selected={n.id === selectedId} onClick={() => { setSelectedId(n.id); setErro(null); }} />
                      </foreignObject>
                    );
                  })}
                </g>
              </svg>
            </div>
            <Legenda />
            <p className="px-4 pb-3 text-xs text-muted-foreground">
              Clique num cartão para ver detalhes · arraste para mover · roda do mouse aproxima
            </p>
          </div>

          {/* Painel lateral */}
          <aside className="p-5">
            {!selected ? (
              <PainelResumo contagem={contagem} editavel={editavel} />
            ) : selected.kind === "etapa" ? (
              <PainelEtapa node={selected} data={data} editavel={editavel} onSelect={(id) => { setSelectedId(id); setErro(null); }} />
            ) : selected.kind === "grade" ? (
              <PainelGrade node={selected} data={data} editavel={editavel} saving={saving} erro={erro} onVincular={vincular} />
            ) : (
              <PainelGrupo node={selected} data={data} editavel={editavel} saving={saving} erro={erro} onVincular={vincular} />
            )}
          </aside>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Card de nó (HTML dentro do SVG via foreignObject) ───────────────────────────

function NodeCard({ node, selected, onClick }: { node: GrafoNode; selected: boolean; onClick: () => void }) {
  const meta = cardMeta(node);
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }}
      className={cn(
        "flex h-full w-full cursor-pointer items-center gap-2.5 rounded-xl border-2 bg-card px-2.5 shadow-sm transition hover:shadow-md",
        meta.border,
        meta.dashed && "border-dashed",
        selected ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "",
      )}
    >
      {node.kind === "etapa" && node.ordem != null && (
        <span
          aria-label={`Etapa número ${node.ordem} na ordem do caminho`}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground"
        >
          {node.ordem}
        </span>
      )}
      <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.tile)}>{meta.icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold leading-tight text-foreground">{node.name}</span>
        <span className={cn("mt-0.5 flex items-center gap-1 text-[11px] font-medium", meta.subColor)}>
          {meta.subIcon}{meta.sub}
        </span>
      </span>
    </div>
  );
}

// Contorno COMPLETO colorido por tipo (estilo do print) + ícone em "tile" arredondado.
function cardMeta(n: GrafoNode): {
  border: string; tile: string; subColor: string; icon: ReactNode; subIcon: ReactNode; sub: string; dashed: boolean;
} {
  if (n.kind === "etapa")
    return { border: "border-primary", tile: "bg-primary/10 text-primary", subColor: "text-muted-foreground", icon: <Milestone className="h-4 w-4" />, subIcon: null, sub: "Etapa formativa", dashed: false };
  if (n.kind === "grade")
    return n.ativo
      ? { border: "border-success", tile: "bg-success/10 text-success", subColor: "text-success", icon: <Layers className="h-4 w-4" />, subIcon: <CheckCircle2 className="h-3 w-3" />, sub: "Grade ativa", dashed: false }
      : { border: "border-warning", tile: "bg-warning/10 text-warning", subColor: "text-warning", icon: <Layers className="h-4 w-4" />, subIcon: <XCircle className="h-3 w-3" />, sub: "Grade inativa", dashed: true };
  return n.vinculado
    ? { border: "border-info", tile: "bg-info/10 text-info", subColor: "text-muted-foreground", icon: <Users className="h-4 w-4" />, subIcon: <Link2 className="h-3 w-3" />, sub: "Com grade", dashed: false }
    : { border: "border-warning", tile: "bg-info/10 text-info", subColor: "text-warning", icon: <Users className="h-4 w-4" />, subIcon: <AlertTriangle className="h-3 w-3" />, sub: "Sem grade", dashed: true };
}

// ── Sub-painéis ───────────────────────────────────────────────────────────────

function PainelResumo({ contagem, editavel }: { contagem: { etapas: number; gAtivas: number; gInativas: number; grpVinc: number; grpSem: number }; editavel: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2"><Network className="h-4 w-4 text-primary" /><h3 className="text-sm font-semibold text-foreground">Explore o caminho</h3></div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Cada cartão é uma <strong>etapa</strong>, uma <strong>grade</strong> ou um <strong>grupo</strong>. As etapas seguem a <strong>ordem numerada</strong>, de cima para baixo (a seta vertical mostra a sequência). A seta liga a grade ao grupo que a usa; o tracejado animado marca grupos <strong>sem grade</strong>. {editavel ? "Clique numa grade ou num grupo para relacionar." : "Clique num cartão para ver detalhes."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Stat icon={<Milestone className="h-4 w-4" />} valor={contagem.etapas} label="Etapas" />
        <Stat icon={<Users className="h-4 w-4" />} valor={contagem.grpVinc + contagem.grpSem} label="Grupos" />
        <Stat icon={<CheckCircle2 className="h-4 w-4 text-success" />} valor={contagem.gAtivas} label="Grades ativas" />
        <Stat icon={<XCircle className="h-4 w-4 text-warning" />} valor={contagem.gInativas} label="Grades inativas" />
      </div>
      {contagem.grpSem > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span className="text-foreground"><strong>{contagem.grpSem}</strong> grupo(s) sem grade vinculada.{editavel ? " Clique na grade ou no grupo para relacionar." : ""}</span>
        </div>
      )}
    </div>
  );
}

function PainelEtapa({ node, data, editavel, onSelect }: {
  node: GrafoNode; data: GrafoCaminho; editavel: boolean; onSelect: (id: string) => void;
}) {
  const grades = node.nivel ? data.gradesPorNivel[node.nivel] ?? [] : [];
  const grupos = data.grupos.filter((g) => g.nivel === node.nivel);
  const ativas = grades.filter((g) => g.ativo).length;
  return (
    <div className="space-y-4">
      <Cabecalho icon={<Milestone className="h-4 w-4 text-primary" />} titulo={node.name} sub="Etapa formativa" />

      {/* Grades desta etapa */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">
          Grades desta etapa ({ativas} ativa(s) · {grades.length - ativas} inativa(s))
        </p>
        {grades.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma grade nesta etapa ainda.</p>}
        {grades.map((g) => (
          <div key={g.id} className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
            <button type="button" onClick={() => onSelect(`grade:${g.id}`)} className="min-w-0 flex-1 text-left">
              <span className="flex items-center gap-1.5 text-sm text-foreground">
                <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{g.nome}</span>
              </span>
              <span className={cn("mt-0.5 flex items-center gap-1 text-[11px] font-medium", g.ativo ? "text-success" : "text-warning")}>
                {g.ativo ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                {g.ativo ? "Ativa" : "Inativa"}
              </span>
            </button>
            {editavel && (
              <Link
                href={`/grades/${g.id}/editar`}
                aria-label={`Editar grade ${g.nome}`}
                className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* Grupos desta etapa */}
      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Grupos nesta etapa ({grupos.length})</p>
        {grupos.length === 0 && <p className="text-xs text-muted-foreground">Nenhum grupo nesta etapa.</p>}
        {grupos.map((gr) => {
          const temGrade = !!gr.gradeId;
          return (
            <button
              key={gr.id} type="button" onClick={() => onSelect(`grupo:${gr.id}`)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-left hover:bg-muted/50"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-sm text-foreground">
                <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="truncate">{gr.nome}</span>
              </span>
              <span className={cn("inline-flex shrink-0 items-center gap-1 text-[11px] font-medium", temGrade ? "text-muted-foreground" : "text-warning")}>
                {temGrade ? <Link2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                {temGrade ? "Com grade" : "Sem grade"}
              </span>
            </button>
          );
        })}
      </div>

      {editavel && (
        <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
          <p className="text-xs text-muted-foreground">
            A etapa de uma grade vem do <strong>plano formativo</strong> dela. Para pôr uma grade nesta etapa, crie ou edite a grade escolhendo um plano desta etapa.
          </p>
          <Link
            href="/grades/novo"
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
          >
            <Plus className="h-3.5 w-3.5" /> Nova grade
          </Link>
        </div>
      )}
    </div>
  );
}

function PainelGrade({ node, data, editavel, saving, erro, onVincular }: {
  node: GrafoNode; data: GrafoCaminho; editavel: boolean; saving: string | null; erro: string | null;
  onVincular: (grupoId: string, gradeId: string | null) => void;
}) {
  const grade = node.nivel ? (data.gradesPorNivel[node.nivel] ?? []).find((g) => g.id === node.refId) : undefined;
  const grupos = data.grupos.filter((g) => g.nivel === node.nivel);
  return (
    <div className="space-y-3">
      <Cabecalho icon={<Layers className="h-4 w-4 text-primary" />} titulo={node.name} sub="Grade formativa" />
      <StatusGrade ativo={!!node.ativo} />
      {grade?.planoNome && <Linha label="Plano" valor={grade.planoNome} />}

      {editavel ? (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Relacionar esta grade aos grupos ({data.nivelLabels[node.nivel ?? ""] ?? node.nivel})</p>
          {grupos.length === 0 && <p className="text-xs text-muted-foreground">Nenhum grupo neste nível.</p>}
          <div className="space-y-1.5">
            {grupos.map((g) => {
              const marcado = g.gradeId === node.refId;
              const ocupadoPorOutra = !!g.gradeId && !marcado;
              return (
                <button
                  key={g.id} type="button" disabled={saving === g.id}
                  onClick={() => onVincular(g.id, marcado ? null : node.refId ?? null)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm transition",
                    marcado ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-foreground">{g.nome}</span>
                    {ocupadoPorOutra && <span className="text-[11px] text-muted-foreground">usa outra grade</span>}
                  </span>
                  {saving === g.id ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                    : marcado ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                    : <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </button>
              );
            })}
          </div>
          {!node.ativo && <p className="flex items-center gap-1 text-xs text-warning"><AlertTriangle className="h-3 w-3" /> Grade inativa: pode ser vinculada, mas está fora de vigência.</p>}
          {erro && <p className="flex items-center gap-1 text-xs text-destructive"><XCircle className="h-3 w-3" /> {erro}</p>}
        </div>
      ) : (
        <Linha label="Grupos usando esta grade" valor={String(data.grupos.filter((g) => g.gradeId === node.refId).length)} />
      )}
    </div>
  );
}

function PainelGrupo({ node, data, editavel, saving, erro, onVincular }: {
  node: GrafoNode; data: GrafoCaminho; editavel: boolean; saving: string | null; erro: string | null;
  onVincular: (grupoId: string, gradeId: string | null) => void;
}) {
  const grupo = data.grupos.find((g) => g.id === node.refId);
  const nivel = grupo?.nivel ?? node.nivel ?? "";
  const opcoes = data.gradesPorNivel[nivel] ?? [];
  const gradeAtual = opcoes.find((g) => g.id === grupo?.gradeId);
  const nivelLabel = data.nivelLabels[nivel] ?? nivel;
  const grupoId = node.refId ?? "";

  return (
    <div className="space-y-3">
      <Cabecalho icon={<Users className="h-4 w-4 text-primary" />} titulo={node.name} sub={`Grupo · ${nivelLabel}`} />
      {node.vinculado && gradeAtual ? (
        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span className="text-foreground">Grade vinculada: <strong>{gradeAtual.nome}</strong>{!gradeAtual.ativo && <span className="ml-1 text-warning">(inativa)</span>}</span>
        </div>
      ) : (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><span className="text-foreground">Sem grade vinculada</span>
        </div>
      )}

      {editavel && (
        <div className="space-y-1.5">
          <label htmlFor="grade-select" className="block text-xs font-medium text-muted-foreground">Vincular grade a este grupo</label>
          <div className="flex items-center gap-2">
            <select
              id="grade-select"
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
              value={grupo?.gradeId ?? ""} disabled={saving === grupoId}
              onChange={(e) => onVincular(grupoId, e.target.value === "" ? null : e.target.value)}
            >
              <option value="">— Sem grade —</option>
              {opcoes.map((g) => <option key={g.id} value={g.id}>{g.nome}{g.ativo ? "" : " (inativa)"}</option>)}
            </select>
            {saving === grupoId && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />}
          </div>
          {opcoes.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma grade cadastrada para este nível.</p>}
          {erro && <p className="flex items-center gap-1 text-xs text-destructive"><XCircle className="h-3 w-3" /> {erro}</p>}
        </div>
      )}
    </div>
  );
}

// ── Legenda ──────────────────────────────────────────────────────────────────
// Vocabulário visual do grafo. Cor NUNCA sozinha: cada item leva ícone + palavra
// (daltonismo + leitura). Os swatches espelham o contorno real dos cartões.

function Legenda() {
  return (
    <div className="space-y-2 border-t border-border px-4 py-3" aria-label="Legenda do caminho formativo">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Cartões</span>
        <LegCartao cor="border-primary" iconCor="text-primary" icon={<Milestone className="h-3.5 w-3.5" />} label="Etapa formativa" />
        <LegCartao cor="border-success" iconCor="text-success" icon={<Layers className="h-3.5 w-3.5" />} label="Grade ativa" />
        <LegCartao cor="border-warning" dashed iconCor="text-warning" icon={<Layers className="h-3.5 w-3.5" />} label="Grade inativa" />
        <LegCartao cor="border-info" iconCor="text-info" icon={<Users className="h-3.5 w-3.5" />} label="Grupo com grade" />
        <LegCartao cor="border-warning" dashed iconCor="text-info" icon={<Users className="h-3.5 w-3.5" />} label="Grupo sem grade" />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Ligações</span>
        <LegLinha tipo="sequencia" label="Sequência das etapas" />
        <LegLinha tipo="solida" label="Vínculo grade → grupo" />
        <LegLinha tipo="tracejada" label="Grupo sem grade (liga à etapa)" />
      </div>
      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">1</span>
        O número indica a ordem das etapas — Período Vocacional primeiro, depois as demais.
      </p>
    </div>
  );
}

function LegCartao({ cor, dashed, iconCor, icon, label }: { cor: string; dashed?: boolean; iconCor: string; icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 bg-card", cor, dashed && "border-dashed")}>
        <span className={iconCor}>{icon}</span>
      </span>
      <span className="text-xs text-foreground">{label}</span>
    </span>
  );
}

function LegLinha({ tipo, label }: { tipo: "solida" | "tracejada" | "sequencia"; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {tipo === "sequencia" ? (
        // Seta vertical (para baixo) — espelha a espinha entre etapas no grafo.
        <svg width="12" height="22" aria-hidden className="shrink-0">
          <line x1="6" y1="1" x2="6" y2="15" strokeWidth="2.8" style={{ stroke: "var(--primary)" }} />
          <path d="M2 15 L6 21 L10 15 z" style={{ fill: "var(--primary)" }} />
        </svg>
      ) : (
        <svg width="26" height="8" aria-hidden className="shrink-0">
          {tipo === "solida" ? (
            <>
              <line x1="1" y1="4" x2="18" y2="4" strokeWidth="2.4" style={{ stroke: "var(--primary)" }} />
              <path d="M18 1 L25 4 L18 7 z" style={{ fill: "var(--primary)" }} />
            </>
          ) : (
            <line x1="1" y1="4" x2="25" y2="4" strokeWidth="2.2" className="aresta-fluxo" style={{ stroke: "var(--muted-foreground)", opacity: 0.7 }} />
          )}
        </svg>
      )}
      <span className="text-xs text-foreground">{label}</span>
    </span>
  );
}

// ── Átomos ───────────────────────────────────────────────────────────────────

function Stat({ icon, valor, label }: { icon: ReactNode; valor: number; label: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="mb-1 text-muted-foreground">{icon}</div>
      <div className="text-xl font-bold text-foreground">{valor}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}

function Cabecalho({ icon, titulo, sub }: { icon: ReactNode; titulo: string; sub: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0"><h3 className="truncate text-sm font-semibold text-foreground">{titulo}</h3><p className="text-xs text-muted-foreground">{sub}</p></div>
    </div>
  );
}

function Linha({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{valor}</p>
    </div>
  );
}

function StatusGrade({ ativo }: { ativo: boolean }) {
  return ativo ? (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-sm font-medium text-success"><CheckCircle2 className="h-4 w-4" /> Ativa</div>
  ) : (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-sm font-medium text-warning"><XCircle className="h-4 w-4" /> Inativa</div>
  );
}
