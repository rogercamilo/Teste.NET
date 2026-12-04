"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  Check,
  ClipboardCheck,
  GraduationCap,
  Info,
  Library,
  Mail,
  MapPin,
  Phone,
  Tag,
  Trash2,
  Type,
  User,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { IconField } from "@/components/forms/icon-field";

const CATEGORIA_LABELS: Record<string, string> = {
  curso: "Curso avulso",
  ministerio: "Ministério",
  equipe: "Equipe",
  outro: "Outro",
};

type StatusPresenca = "presente" | "ausente" | "justificado";

const STATUS_META: Record<StatusPresenca, { label: string; on: string }> = {
  presente: { label: "Presente", on: "bg-emerald-600 text-white border-emerald-600" },
  ausente: { label: "Ausente", on: "bg-rose-600 text-white border-rose-600" },
  justificado: { label: "Justificado", on: "bg-amber-500 text-white border-amber-500" },
};

interface Option {
  id: string;
  nome: string;
}

interface Inscricao {
  id: string;
  formandoId: string;
  nome: string;
  email: string;
  telefone: string;
  ativo: boolean;
}

interface Agendamento {
  id: string;
  tema: string;
  dataInicio: string;
  local: string | null;
}

interface Presenca {
  agendamentoId: string;
  formandoId: string;
  status: StatusPresenca | null;
}

interface Estrutura {
  id: string;
  nome: string;
  categoria: string | null;
  localReuniao: string | null;
  formadorNome: string | null;
  planoNome: string | null;
  gradeNome: string | null;
  vigenciaInicio: string | null;
}

interface Props {
  gestao: boolean;
  podeChamada: boolean;
  estrutura: Estrutura;
  inscricoes: Inscricao[];
  formandosDisponiveis: Option[];
  agendamentos: Agendamento[];
  presencas: Presenca[];
}

function fmtData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

export default function EstruturaDetailClient({
  gestao,
  podeChamada,
  estrutura,
  inscricoes,
  formandosDisponiveis,
  agendamentos,
  presencas,
}: Props) {
  const router = useRouter();

  // ── Participantes ──────────────────────────────────────────────────────────
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [modo, setModo] = useState<"existente" | "novo">("existente");
  const [formandoId, setFormandoId] = useState("");
  const [novo, setNovo] = useState({ nome: "", email: "", telefone: "" });

  // ── Agenda / chamada ───────────────────────────────────────────────────────
  const [novoEncontro, setNovoEncontro] = useState(false);
  const [savingEncontro, setSavingEncontro] = useState(false);
  const [encontro, setEncontro] = useState({ tema: "", data: new Date().toISOString().slice(0, 10), local: "" });
  // Mapa `${agendamentoId}:${formandoId}` → status, semeado pelas presenças salvas.
  const presencaInicial = useMemo(() => {
    const m = new Map<string, StatusPresenca>();
    for (const p of presencas) if (p.status) m.set(`${p.agendamentoId}:${p.formandoId}`, p.status);
    return m;
  }, [presencas]);
  const [chamadaAberta, setChamadaAberta] = useState<string | null>(null);
  const [marcacoes, setMarcacoes] = useState<Map<string, StatusPresenca>>(new Map());
  const [savingChamada, setSavingChamada] = useState(false);

  async function handleInscrever() {
    const body =
      modo === "existente"
        ? { formandoId }
        : { novo: { nome: novo.nome.trim(), email: novo.email.trim() || undefined, telefone: novo.telefone.trim() || undefined } };
    if (modo === "existente" && !formandoId) return toast.error("Selecione um participante.");
    if (modo === "novo" && !novo.nome.trim()) return toast.error("Informe o nome do participante.");

    setSaving(true);
    try {
      const res = await fetch(`/api/formacao-especifica/estruturas/${estrutura.id}/inscricoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao inscrever participante");
      }
      toast.success("Participante inscrito!");
      setOpen(false);
      setFormandoId("");
      setNovo({ nome: "", email: "", telefone: "" });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao inscrever");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemover(inscricaoId: string) {
    setRemoving(inscricaoId);
    try {
      const res = await fetch(`/api/formacao-especifica/estruturas/${estrutura.id}/inscricoes/${inscricaoId}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao remover");
      }
      toast.success("Participante removido da formação.");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao remover");
    } finally {
      setRemoving(null);
    }
  }

  async function handleCriarEncontro() {
    if (!encontro.tema.trim()) return toast.error("Informe o tema do encontro.");
    setSavingEncontro(true);
    try {
      const res = await fetch("/api/agendamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoEvento: "outro",
          formacaoTema: encontro.tema.trim(),
          dataInicio: `${encontro.data}T12:00:00`,
          local: encontro.local.trim() || undefined,
          grupoFormacaoId: estrutura.id,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao criar encontro");
      }
      toast.success("Encontro criado!");
      setNovoEncontro(false);
      setEncontro({ tema: "", data: new Date().toISOString().slice(0, 10), local: "" });
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar encontro");
    } finally {
      setSavingEncontro(false);
    }
  }

  function abrirChamada(agendamentoId: string) {
    const inicial = new Map<string, StatusPresenca>();
    for (const i of inscricoes) {
      const s = presencaInicial.get(`${agendamentoId}:${i.formandoId}`);
      if (s) inicial.set(i.formandoId, s);
    }
    setMarcacoes(inicial);
    setChamadaAberta(agendamentoId);
  }

  function setStatus(formandoId: string, status: StatusPresenca) {
    setMarcacoes((prev) => {
      const next = new Map(prev);
      if (next.get(formandoId) === status) next.delete(formandoId);
      else next.set(formandoId, status);
      return next;
    });
  }

  async function salvarChamada() {
    if (!chamadaAberta) return;
    const payload = [...marcacoes.entries()].map(([formandoId, status]) => ({ formandoId, status }));
    if (payload.length === 0) return toast.error("Marque ao menos um participante.");
    setSavingChamada(true);
    try {
      const res = await fetch("/api/presencas/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agendamentoId: chamadaAberta, marcacoes: payload }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao salvar a chamada");
      }
      toast.success("Chamada salva.");
      setChamadaAberta(null);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar a chamada");
    } finally {
      setSavingChamada(false);
    }
  }

  const chamadaAgendamento = agendamentos.find((a) => a.id === chamadaAberta);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" className="gap-1.5 -ml-2 text-muted-foreground" onClick={() => router.push("/formacao-especifica")}>
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Button>

      {/* Cabeçalho */}
      <div className="flex items-start gap-3">
        <GraduationCap className="h-6 w-6 text-primary shrink-0 mt-0.5" />
        <div className="min-w-0">
          <h1 className="text-lg font-semibold leading-snug">{estrutura.nome}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {estrutura.categoria && (
              <span className="inline-flex items-center gap-1">
                <Tag className="h-3.5 w-3.5" /> {CATEGORIA_LABELS[estrutura.categoria] ?? estrutura.categoria}
              </span>
            )}
            {estrutura.formadorNome && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" /> {estrutura.formadorNome}
              </span>
            )}
            {estrutura.localReuniao && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {estrutura.localReuniao}
              </span>
            )}
            {estrutura.planoNome && (
              <span className="inline-flex items-center gap-1">
                <BookOpen className="h-3.5 w-3.5" /> {estrutura.planoNome}
              </span>
            )}
            {estrutura.gradeNome && (
              <span className="inline-flex items-center gap-1">
                <Library className="h-3.5 w-3.5" /> {estrutura.gradeNome}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <p>
          Esta formação <strong className="text-foreground">não</strong> segue o caminho canônico vocacional.
          Inscreva membros (em paralelo à jornada deles) ou participantes novos, e registre os encontros e a
          chamada aqui mesmo.
        </p>
      </div>

      <Tabs defaultValue="participantes">
        <TabsList>
          <TabsTrigger value="participantes" className="gap-1.5 text-xs">
            <Users className="h-3.5 w-3.5" /> Participantes ({inscricoes.length})
          </TabsTrigger>
          <TabsTrigger value="agenda" className="gap-1.5 text-xs">
            <CalendarDays className="h-3.5 w-3.5" /> Agenda e chamada
          </TabsTrigger>
        </TabsList>

        {/* ── Participantes ─────────────────────────────────────────────────── */}
        <TabsContent value="participantes" className="space-y-3 pt-4">
          {gestao && (
            <div className="flex justify-end">
              <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                <UserPlus className="h-4 w-4" /> Inscrever
              </Button>
            </div>
          )}

          {inscricoes.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-0">
                <EmptyState
                  icon={Users}
                  title="Nenhum participante inscrito"
                  description={
                    gestao
                      ? "Inscreva membros existentes (em paralelo à jornada deles) ou participantes novos."
                      : "Ainda não há participantes inscritos nesta formação."
                  }
                  action={
                    gestao ? (
                      <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                        <UserPlus className="h-4 w-4" /> Inscrever
                      </Button>
                    ) : undefined
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-2">
              {inscricoes.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-snug truncate">{i.nome}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {i.email && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="h-3 w-3" /> {i.email}
                        </span>
                      )}
                      {i.telefone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {i.telefone}
                        </span>
                      )}
                      {!i.ativo && <Badge variant="outline" className="text-[10px]">Inativo</Badge>}
                    </div>
                  </div>
                  {gestao && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={removing === i.id}
                      onClick={() => handleRemover(i.id)}
                      aria-label={`Remover ${i.nome}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Agenda e chamada ──────────────────────────────────────────────── */}
        <TabsContent value="agenda" className="space-y-3 pt-4">
          {gestao && (
            <div className="flex justify-end">
              <Button size="sm" className="gap-1.5" onClick={() => setNovoEncontro(true)}>
                <CalendarPlus className="h-4 w-4" /> Novo encontro
              </Button>
            </div>
          )}

          {agendamentos.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-0">
                <EmptyState
                  icon={CalendarDays}
                  title="Nenhum encontro agendado"
                  description={
                    gestao
                      ? "Crie o primeiro encontro para registrar a presença dos participantes."
                      : "Ainda não há encontros agendados nesta formação."
                  }
                  action={
                    gestao ? (
                      <Button size="sm" className="gap-1.5" onClick={() => setNovoEncontro(true)}>
                        <CalendarPlus className="h-4 w-4" /> Novo encontro
                      </Button>
                    ) : undefined
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-2">
              {agendamentos.map((a) => {
                const marcadas = presencas.filter((p) => p.agendamentoId === a.id && p.status).length;
                return (
                  <div key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug truncate">{a.tema}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3 w-3" /> {fmtData(a.dataInicio)}
                        </span>
                        {a.local && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" /> {a.local}
                          </span>
                        )}
                        {marcadas > 0 && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Check className="h-3 w-3" /> {marcadas} marcado(s)
                          </span>
                        )}
                      </div>
                    </div>
                    {podeChamada && (
                      <Button variant="outline" size="sm" className="shrink-0 gap-1.5" onClick={() => abrirChamada(a.id)}>
                        <ClipboardCheck className="h-4 w-4" /> Chamada
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Diálogo de inscrição */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Inscrever participante</DialogTitle>
            <DialogDescription>
              Escolha um membro existente (participa em paralelo à jornada dele) ou cadastre um novo.
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setModo("existente")}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${modo === "existente" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
            >
              Membro existente
            </button>
            <button
              type="button"
              onClick={() => setModo("novo")}
              className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${modo === "novo" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground"}`}
            >
              Participante novo
            </button>
          </div>

          {modo === "existente" ? (
            <IconField icon={User} label="Participante">
              <Select value={formandoId} onValueChange={(v) => setFormandoId(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {formandoId ? (formandosDisponiveis.find((f) => f.id === formandoId)?.nome ?? "—") : "— Selecionar —"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {formandosDisponiveis.length === 0 ? (
                    <SelectItem value="__none__" disabled>Nenhum disponível</SelectItem>
                  ) : (
                    formandosDisponiveis.map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </IconField>
          ) : (
            <div className="grid gap-3">
              <IconField icon={Type} label="Nome" required>
                <Input value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Nome completo" />
              </IconField>
              <IconField icon={Mail} label="E-mail">
                <Input type="email" value={novo.email} onChange={(e) => setNovo({ ...novo, email: e.target.value })} placeholder="opcional" />
              </IconField>
              <IconField icon={Phone} label="Telefone">
                <Input value={novo.telefone} onChange={(e) => setNovo({ ...novo, telefone: e.target.value })} placeholder="opcional" />
              </IconField>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button size="sm" onClick={handleInscrever} disabled={saving}>{saving ? "Inscrevendo…" : "Inscrever"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diálogo novo encontro */}
      <Dialog open={novoEncontro} onOpenChange={setNovoEncontro}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo encontro</DialogTitle>
            <DialogDescription>Cria um encontro desta formação na agenda.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <IconField icon={Type} label="Tema" required>
              <Input value={encontro.tema} onChange={(e) => setEncontro({ ...encontro, tema: e.target.value })} placeholder="Ex.: Aula 1 — Introdução" />
            </IconField>
            <IconField icon={CalendarDays} label="Data">
              <Input type="date" value={encontro.data} onChange={(e) => setEncontro({ ...encontro, data: e.target.value })} />
            </IconField>
            <IconField icon={MapPin} label="Local">
              <Input value={encontro.local} onChange={(e) => setEncontro({ ...encontro, local: e.target.value })} placeholder="opcional" />
            </IconField>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setNovoEncontro(false)} disabled={savingEncontro}>Cancelar</Button>
            <Button size="sm" onClick={handleCriarEncontro} disabled={savingEncontro}>{savingEncontro ? "Criando…" : "Criar encontro"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diálogo de chamada */}
      <Dialog open={chamadaAberta !== null} onOpenChange={(v) => !v && setChamadaAberta(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Chamada</DialogTitle>
            <DialogDescription>
              {chamadaAgendamento ? `${chamadaAgendamento.tema} · ${fmtData(chamadaAgendamento.dataInicio)}` : ""}
            </DialogDescription>
          </DialogHeader>

          {inscricoes.length === 0 ? (
            <p className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              Inscreva participantes antes de fazer a chamada.
            </p>
          ) : (
            <div className="grid max-h-[50vh] gap-2 overflow-y-auto pr-1">
              {inscricoes.map((i) => {
                const atual = marcacoes.get(i.formandoId);
                return (
                  <div key={i.formandoId} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2">
                    <span className="min-w-0 truncate text-sm">{i.nome}</span>
                    <div className="flex shrink-0 gap-1">
                      {(Object.keys(STATUS_META) as StatusPresenca[]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setStatus(i.formandoId, s)}
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${atual === s ? STATUS_META[s].on : "border-border text-muted-foreground hover:bg-accent"}`}
                        >
                          {STATUS_META[s].label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
              <X className="h-3 w-3" /> Clique de novo para desmarcar
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setChamadaAberta(null)} disabled={savingChamada}>Fechar</Button>
              <Button size="sm" onClick={salvarChamada} disabled={savingChamada || inscricoes.length === 0}>
                {savingChamada ? "Salvando…" : "Salvar chamada"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
