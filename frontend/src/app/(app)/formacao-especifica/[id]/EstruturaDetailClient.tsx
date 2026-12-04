"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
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
} from "lucide-react";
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

interface Inscricao {
  id: string;
  formandoId: string;
  nome: string;
  email: string;
  telefone: string;
  ativo: boolean;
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
  estrutura: Estrutura;
  inscricoes: Inscricao[];
  formandosDisponiveis: Option[];
}

export default function EstruturaDetailClient({ gestao, estrutura, inscricoes, formandosDisponiveis }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [modo, setModo] = useState<"existente" | "novo">("existente");
  const [formandoId, setFormandoId] = useState("");
  const [novo, setNovo] = useState({ nome: "", email: "", telefone: "" });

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
      const res = await fetch(`/api/formacao-especifica/estruturas/${estrutura.id}/inscricoes/${inscricaoId}`, {
        method: "DELETE",
      });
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

      {/* Agenda/presença: reutiliza a estrutura padrão */}
      <div className="flex items-start gap-2.5 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary mt-0.5" />
        <p>
          A agenda e a chamada desta formação usam a mesma mecânica dos grupos: crie os encontros
          na <Link href="/agenda" className="text-primary underline underline-offset-2">Agenda</Link> vinculados a esta formação e faça a presença dos participantes inscritos abaixo.
          Esta formação <strong className="text-foreground">não</strong> segue o caminho canônico vocacional.
        </p>
      </div>

      {/* Participantes */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold inline-flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          Participantes ({inscricoes.length})
        </h2>
        {gestao && (
          <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
            <UserPlus className="h-4 w-4" /> Inscrever
          </Button>
        )}
      </div>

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
    </div>
  );
}
