import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  toGrupoFormacao,
  toFormando,
  toAgendamento,
  toPresenca,
  toComentario,
  toPlano,
  toGrade,
  toRelatorio,
} from "@/lib/converters";
import GrupoFormacaoDetail from "./GrupoFormacaoDetail";
import { capituloCampos } from "@/lib/leituras-store";
import { avaliarCadenciaAcompanhamento, normalizarCadencia } from "@/lib/acompanhamento-cadencia";
import type { CadenciaStatusMap } from "@/lib/acompanhamento-cadencia";
import type { PerfilUsuario, Usuario } from "@/types";

export default async function GrupoFormacaoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, session] = await Promise.all([params, getAuthSession()]);

  if (!session?.user) redirect("/login");

  const user = session.user as {
    role?: string;
    id?: string;
    organizacaoId?: string;
    grupoFormacaoId?: string | null;
  };

  if (!user.organizacaoId) redirect("/login");

  if (user.role === "formador_comunitario" && user.grupoFormacaoId !== id) {
    redirect(`/grupos-formacao/${user.grupoFormacaoId ?? ""}`);
  }

  const orgId = user.organizacaoId;

  const grupo = await prisma.grupoFormacao.findFirst({
    where: { id, organizacaoId: orgId },
  });

  if (!grupo) redirect("/grupos-formacao");

  const [formandos, agendamentos, planos, grades, usuarios, relatorios, leituras, retirosLiberados] =
    await Promise.all([
      prisma.formando.findMany({
        where: { grupoFormacaoId: id, organizacaoId: orgId, deletedAt: null },
        include: { progressoEtapas: true },
        orderBy: { nome: "asc" },
      }),
      prisma.agendamento.findMany({
        // Eventos coletivos que alcançam esta morada: amarrados a ela pelo campo
        // legado (1 grupo), pela junção multi-grupo (item 1.7) OU org-wide ("todos
        // os grupos", sem grupo-alvo). Nos org-wide, Convocação Geral e Reunião/
        // Assembleia Geral envolvem TODA a org (qualquer nível); formação/retiro/
        // outro sem grupo valem só para as moradas do MESMO nível. Acompanhamento
        // Comunitário (1:1 privado) nunca entra aqui.
        where: {
          organizacaoId: orgId,
          deletedAt: null,
          tipoEvento: { not: "acompanhamento_comunitario" },
          OR: [
            { grupoFormacaoId: id },
            { grupos: { some: { grupoFormacaoId: id } } },
            { grupoFormacaoId: null, grupos: { none: {} }, tipoEvento: { in: ["convocacao", "reuniao"] } },
            ...(grupo.nivelFormativo
              ? [{
                  grupoFormacaoId: null,
                  grupos: { none: {} },
                  tipoEvento: { in: ["formacao", "formacao_complementar", "retiro", "outro"] },
                  nivelFormativo: grupo.nivelFormativo,
                }]
              : []),
          ],
        },
        include: { grupos: { select: { grupoFormacaoId: true } } },
        orderBy: { dataInicio: "desc" },
      }),
      prisma.planoFormativo.findMany({
        where: {
          OR: [{ organizacaoId: orgId }, { isGlobal: true }],
          status: { not: "arquivado" },
        },
        include: { eixos: { orderBy: { ordem: "asc" } }, retiros: true },
        orderBy: { nome: "asc" },
      }),
      prisma.gradeFormativa.findMany({
        where: {
          OR: [{ organizacaoId: orgId }, { isGlobal: true }],
          ativo: true,
        },
        include: {
          eixos: {
            orderBy: { ordem: "asc" },
            include: { etapas: { orderBy: { ordem: "asc" } } },
          },
        },
        orderBy: { nome: "asc" },
      }),
      prisma.usuario.findMany({
        where: { organizacaoId: orgId, ativo: true, deletedAt: null },
        orderBy: { nome: "asc" },
      }),
      prisma.relatorioEtapa.findMany({
        where: { organizacaoId: orgId, formando: { grupoFormacaoId: id } },
        include: { formador: { select: { nome: true } } },
      }),
      prisma.leituraVocacional.findMany({
        where: { turmaId: id, organizacaoId: orgId },
        orderBy: { ordem: "asc" },
        include: { capitulos: { orderBy: { numero: "asc" }, select: capituloCampos } },
      }),
      prisma.retiroMaterialLiberacao.findMany({
        where: { grupoFormacaoId: id, organizacaoId: orgId },
        select: { retiroPlanoId: true },
      }),
    ]);

  const formandoIds = formandos.map((f) => f.id);
  const agendamentoIds = agendamentos.map((a) => a.id);

  const [presencas, comentarios, orgCadencia, ultimosAcomp] = await Promise.all([
    agendamentoIds.length > 0
      ? prisma.presencaFormacao.findMany({
          where: { agendamentoId: { in: agendamentoIds }, organizacaoId: orgId },
        })
      : Promise.resolve([]),
    formandoIds.length > 0
      ? prisma.comentarioFormando.findMany({
          where: { formandoId: { in: formandoIds }, organizacaoId: orgId },
          orderBy: { criadoEm: "desc" },
        })
      : Promise.resolve([]),
    prisma.organizacao.findUnique({ where: { id: orgId }, select: { cadenciaAcompanhamentoMeses: true } }),
    formandoIds.length > 0
      ? prisma.acompanhamentoFormando.groupBy({
          by: ["formandoId"],
          where: { formandoId: { in: formandoIds }, organizacaoId: orgId },
          _max: { data: true },
        })
      : Promise.resolve([] as { formandoId: string; _max: { data: Date | null } }[]),
  ]);

  // Sinal "em dia / atrasado" do dever de acompanhamento 1:1 (motor único).
  const cadenciaMeses = normalizarCadencia(orgCadencia?.cadenciaAcompanhamentoMeses);
  const ultimoAcompMap = new Map(ultimosAcomp.map((r) => [r.formandoId, r._max.data ?? null]));
  const cadenciaStatus: CadenciaStatusMap = {};
  for (const fid of formandoIds) {
    const cad = avaliarCadenciaAcompanhamento(cadenciaMeses, ultimoAcompMap.get(fid) ?? null);
    cadenciaStatus[fid] = { status: cad.status, diasAtraso: cad.diasAtraso };
  }

  const initialUsuarios: Usuario[] = usuarios.map((u) => ({
    id: u.id,
    nome: u.nome,
    email: u.email,
    perfil: u.perfil as PerfilUsuario,
    ativo: u.ativo,
    foto: u.foto ?? undefined,
    criadoEm: u.criadoEm.toISOString(),
    grupoFormacaoId: u.grupoFormacaoId ?? undefined,
  }));

  return (
    <GrupoFormacaoDetail
      id={id}
      userRole={user.role ?? "formador_comunitario"}
      userId={user.id ?? ""}
      initialGrupoFormacao={toGrupoFormacao(grupo)}
      initialFormandos={formandos.map(toFormando)}
      cadenciaStatus={cadenciaStatus}
      initialAgendamentos={agendamentos.map(toAgendamento)}
      initialPresencas={presencas.map(toPresenca)}
      initialComentarios={comentarios.map(toComentario)}
      initialPlanos={planos.map(toPlano)}
      initialGrades={grades.map(toGrade)}
      initialUsuarios={initialUsuarios}
      initialRelatorios={relatorios.map(toRelatorio)}
      initialRetirosLiberados={retirosLiberados.map((l) => l.retiroPlanoId)}
      initialLeituras={leituras.map((l) => ({
        id: l.id,
        titulo: l.titulo,
        autor: l.autor,
        capaUrl: l.capaUrl,
        ordem: l.ordem,
        ativo: l.ativo,
        capitulos: l.capitulos,
      }))}
    />
  );
}
