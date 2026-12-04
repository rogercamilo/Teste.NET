import { redirect, notFound } from "next/navigation";
import { getAuthSession } from "@/lib/request-context";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth-helpers";
import { hasFormacaoEspecificaAccess, isGestao, temPermissao } from "@/types";
import EstruturaDetailClient from "./EstruturaDetailClient";

export const dynamic = "force-dynamic";

export default async function EstruturaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getAuthSession();
  const user = session?.user as SessionUser | undefined;
  if (!user?.organizacaoId) redirect("/login");

  const org = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { formacaoEspecificaHabilitado: true, termoFormacaoEspecifica: true },
  });
  if (!hasFormacaoEspecificaAccess(org?.formacaoEspecificaHabilitado)) redirect("/dashboard");
  if (!temPermissao(user.role, "formador_comunitario")) redirect("/dashboard");

  const { id } = await params;
  const gestao = isGestao(user.role);

  const estrutura = await prisma.grupoFormacao.findFirst({
    where: {
      id,
      organizacaoId: user.organizacaoId,
      tipo: "especifica",
      ...(gestao ? {} : { formadorId: user.id }),
    },
    omit: { imagemUrl: true },
    include: {
      formador: { select: { id: true, nome: true } },
      plano: { select: { id: true, nome: true } },
      grade: { select: { id: true, nome: true } },
    },
  });
  if (!estrutura) notFound();

  const [inscricoes, formandosOrg, agendamentos] = await Promise.all([
    prisma.inscricaoFormacaoEspecifica.findMany({
      where: { estruturaId: id, organizacaoId: user.organizacaoId },
      orderBy: { dataInscricao: "desc" },
      include: { formando: { select: { id: true, nome: true, email: true, telefone: true, ativo: true } } },
    }),
    // Lista para inscrever formandos existentes (gestão). Omitimos foto (payload).
    gestao
      ? prisma.formando.findMany({
          where: { organizacaoId: user.organizacaoId, deletedAt: null },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
          take: 1000,
        })
      : Promise.resolve([]),
    // Encontros desta formação (agenda reutilizada) — mais recentes primeiro.
    prisma.agendamento.findMany({
      where: { grupoFormacaoId: id, organizacaoId: user.organizacaoId, deletedAt: null },
      orderBy: { dataInicio: "desc" },
      select: { id: true, formacaoTema: true, dataInicio: true, local: true },
    }),
  ]);

  const presencas = agendamentos.length
    ? await prisma.presencaFormacao.findMany({
        where: { agendamentoId: { in: agendamentos.map((a) => a.id) }, organizacaoId: user.organizacaoId },
        select: { agendamentoId: true, formandoId: true, statusFormador: true },
      })
    : [];

  const inscritosIds = new Set(inscricoes.map((i) => i.formandoId));
  // Chamada: gestão sempre; FC só se for o formador responsável pela estrutura.
  const podeChamada = gestao || estrutura.formadorId === user.id;

  return (
    <EstruturaDetailClient
      gestao={gestao}
      podeChamada={podeChamada}
      agendamentos={agendamentos.map((a) => ({
        id: a.id,
        tema: a.formacaoTema,
        dataInicio: a.dataInicio.toISOString(),
        local: a.local,
      }))}
      presencas={presencas.map((p) => ({
        agendamentoId: p.agendamentoId,
        formandoId: p.formandoId,
        status: (p.statusFormador as "presente" | "ausente" | "justificado" | null) ?? null,
      }))}
      estrutura={{
        id: estrutura.id,
        nome: estrutura.nome,
        categoria: estrutura.categoriaEspecifica,
        localReuniao: estrutura.localReuniao,
        formadorNome: estrutura.formador?.nome ?? null,
        planoNome: estrutura.plano?.nome ?? null,
        gradeNome: estrutura.grade?.nome ?? null,
        vigenciaInicio: estrutura.vigenciaInicio?.toISOString() ?? null,
      }}
      inscricoes={inscricoes.map((i) => ({
        id: i.id,
        formandoId: i.formandoId,
        nome: i.formando.nome,
        email: i.formando.email,
        telefone: i.formando.telefone,
        ativo: i.formando.ativo,
      }))}
      formandosDisponiveis={formandosOrg.filter((f) => !inscritosIds.has(f.id))}
    />
  );
}
