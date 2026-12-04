"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, GraduationCap, Info, Library, Lock, MapPin, Plus, Tag, Type, User, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { isGestao } from "@/types";
import { useTermos } from "@/lib/data-store";

/** Sentinela para a opção "nenhum" nos selects (base-ui não aceita value vazio). */
const NENHUM = "__nenhum__";

const CATEGORIA_LABELS: Record<string, string> = {
  curso: "Curso avulso",
  ministerio: "Ministério",
  equipe: "Equipe",
  outro: "Outro",
};

interface Option {
  id: string;
  nome: string;
}

interface EstruturaRow {
  id: string;
  nome: string;
  categoria: string | null;
  localReuniao: string | null;
  formadorNome: string | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  totalParticipantes: number;
}

interface Props {
  userRole: string;
  isAdmin: boolean;
  termo: string;
  formadores: Option[];
  planos: Option[];
  grades: Option[];
  cotaUsada: number;
  /** null = ilimitado (PERSONALIZADO); 0 = sem assinatura ativa; N = teto do plano. */
  cotaLimite: number | null;
  estruturas: EstruturaRow[];
}

export default function FormacaoEspecificaClient({
  userRole,
  isAdmin,
  termo,
  formadores,
  planos,
  grades,
  cotaUsada,
  cotaLimite,
  estruturas,
}: Props) {
  const router = useRouter();
  const { formador: termoFormador } = useTermos();
  const gestao = isGestao(userRole);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const noLimite = cotaLimite !== null && cotaUsada >= cotaLimite;
  const podeCriar = gestao && !noLimite;

  const [form, setForm] = useState({
    nome: "",
    categoria: "curso",
    localReuniao: "",
    formadorId: "",
    planoId: "",
    gradeId: "",
    vigenciaInicio: new Date().toISOString().slice(0, 10),
  });

  async function handleCreate() {
    if (!form.nome.trim()) return toast.error("Informe o nome da formação.");
    setSaving(true);
    try {
      const res = await fetch("/api/formacao-especifica/estruturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: form.nome.trim(),
          categoria: form.categoria || undefined,
          localReuniao: form.localReuniao.trim() || undefined,
          formadorId: form.formadorId || undefined,
          planoId: form.planoId || undefined,
          gradeId: form.gradeId || undefined,
          vigenciaInicio: form.vigenciaInicio || undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Falha ao criar formação específica");
      }
      toast.success("Formação específica criada!");
      setOpen(false);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar formação específica");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <GraduationCap className="h-6 w-6 text-primary" />
          <div>
            <h1 className="text-lg font-semibold">{termo}</h1>
            <p className="text-sm text-muted-foreground">
              Cursos avulsos e formações de ministérios ou equipes.
            </p>
          </div>
        </div>
        {podeCriar && (
          <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Nova formação
          </Button>
        )}
      </div>

      {/* Nota: o que é a seção */}
      <div className="flex gap-2.5 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <div className="space-y-1.5">
          <p className="text-foreground font-medium">Como esta seção funciona</p>
          <p>
            Reúne formações específicas — um curso avulso ou a formação de um ministério/equipe.
            Cada uma reutiliza a estrutura dos grupos (agenda, presença, plano e grade) e pode
            inscrever membros já existentes (em paralelo à jornada deles) ou participantes novos.
            Não segue o caminho canônico vocacional.
          </p>
          {cotaLimite !== null && (
            <p>
              Uso do plano: <strong className="text-foreground">{cotaUsada} de {cotaLimite}</strong> estruturas.
            </p>
          )}
        </div>
      </div>

      {/* Cota atingida — mensagem por papel */}
      {gestao && noLimite && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          {isAdmin ? (
            <div className="space-y-2">
              <p className="font-medium">
                Você atingiu o limite de {cotaLimite === 0 ? "formações específicas" : `${cotaLimite} formações específicas`} do seu plano.
              </p>
              <p>Contrate o próximo plano para liberar mais estruturas.</p>
              <Button size="sm" variant="outline" className="h-7 gap-1.5 border-amber-400 text-amber-900 hover:bg-amber-100 dark:text-amber-100" onClick={() => router.push("/precos")}>
                Ver planos
              </Button>
            </div>
          ) : (
            <p className="font-medium">
              O limite de estruturas do plano foi atingido. Fale com o administrador da sua
              organização para liberar mais.
            </p>
          )}
        </div>
      )}

      {estruturas.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-0">
            <EmptyState
              icon={GraduationCap}
              title="Nenhuma formação específica"
              description={
                podeCriar
                  ? "Crie a primeira formação específica para começar."
                  : gestao
                    ? "O limite do plano foi atingido — contrate o próximo plano para criar novas."
                    : "Ainda não há formações específicas para acompanhar."
              }
              action={
                podeCriar ? (
                  <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
                    <Plus className="h-4 w-4" /> Nova formação
                  </Button>
                ) : undefined
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {estruturas.map((e) => {
            const ativa = !e.vigenciaFim;
            return (
              <button
                key={e.id}
                onClick={() => router.push(`/formacao-especifica/${e.id}`)}
                className="text-left rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40 hover:bg-accent/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-medium text-sm leading-snug">{e.nome}</h2>
                  <Badge variant={ativa ? "default" : "outline"} className="text-[10px] shrink-0">
                    {ativa ? "Em curso" : "Encerrada"}
                  </Badge>
                </div>
                {e.categoria && (
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Tag className="h-3 w-3" /> {CATEGORIA_LABELS[e.categoria] ?? e.categoria}
                  </span>
                )}
                {e.formadorNome && (
                  <p className="mt-1 text-xs text-muted-foreground">{termoFormador}: {e.formadorNome}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {e.totalParticipantes} participante(s)
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Nova formação específica</DialogTitle>
            <DialogDescription>
              Reutiliza a estrutura de grupos (agenda, presença, plano e grade). Sem caminho canônico.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <IconField icon={Type} label="Nome da formação" required>
              <Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Curso de Liturgia 2026" />
            </IconField>
            <IconField icon={Tag} label="Categoria">
              <Select value={form.categoria} onValueChange={(v) => setForm({ ...form, categoria: v ?? "curso" })}>
                <SelectTrigger className="w-full">
                  <SelectValue>{CATEGORIA_LABELS[form.categoria] ?? "Curso avulso"}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="curso">Curso avulso</SelectItem>
                  <SelectItem value="ministerio">Ministério</SelectItem>
                  <SelectItem value="equipe">Equipe</SelectItem>
                  <SelectItem value="outro">Outro</SelectItem>
                </SelectContent>
              </Select>
            </IconField>
            <IconField icon={MapPin} label="Local de reunião">
              <Input value={form.localReuniao} onChange={(e) => setForm({ ...form, localReuniao: e.target.value })} />
            </IconField>
            <IconField icon={User} label={`${termoFormador} responsável`}>
              <Select
                value={form.formadorId || NENHUM}
                onValueChange={(v) => setForm({ ...form, formadorId: !v || v === NENHUM ? "" : v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {form.formadorId ? (formadores.find((f) => f.id === form.formadorId)?.nome ?? "—") : "— Selecionar —"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>— Selecionar —</SelectItem>
                  {formadores.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </IconField>
            <IconField icon={BookOpen} label="Plano formativo">
              <Select
                value={form.planoId || NENHUM}
                onValueChange={(v) => setForm({ ...form, planoId: !v || v === NENHUM ? "" : v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {form.planoId ? (planos.find((p) => p.id === form.planoId)?.nome ?? "—") : "— Opcional —"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>— Opcional —</SelectItem>
                  {planos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </IconField>
            <IconField icon={Library} label="Grade formativa">
              <Select
                value={form.gradeId || NENHUM}
                onValueChange={(v) => setForm({ ...form, gradeId: !v || v === NENHUM ? "" : v })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {form.gradeId ? (grades.find((g) => g.id === form.gradeId)?.nome ?? "—") : "— Opcional —"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NENHUM}>— Opcional —</SelectItem>
                  {grades.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </IconField>
            <IconField icon={MapPin}>
              <div className="grid gap-1.5">
                <Label>Início</Label>
                <Input type="date" value={form.vigenciaInicio} onChange={(e) => setForm({ ...form, vigenciaInicio: e.target.value })} />
              </div>
            </IconField>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={saving}>Cancelar</Button>
            <Button size="sm" onClick={handleCreate} disabled={saving}>{saving ? "Criando…" : "Criar formação"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
