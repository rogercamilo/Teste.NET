import { redirect } from "next/navigation";
import { getAuthSession } from "@/lib/request-context";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth-helpers";
import { hasFormacaoEspecificaAccess, isGestao, isAdminOrAbove, temPermissao } from "@/types";
import { getLimits } from "@/lib/plan-limits";
import FormacaoEspecificaClient from "./FormacaoEspecificaClient";

export const dynamic = "force-dynamic";

export default async function FormacaoEspecificaPage() {
  const session = await getAuthSession();
  const user = session?.user as SessionUser | undefined;
  if (!user?.organizacaoId) redirect("/login");

  const org = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { formacaoEspecificaHabilitado: true, termoFormacaoEspecifica: true, planoAssinatura: true },
  });
  if (!hasFormacaoEspecificaAccess(org?.formacaoEspecificaHabilitado)) redirect("/dashboard");
  if (!temPermissao(user.role, "formador_comunitario")) redirect("/dashboard");

  const gestao = isGestao(user.role);
  const where = {
    organizacaoId: user.organizacaoId,
    tipo: "especifica" as const,
    ...(gestao ? {} : { formadorId: user.id }),
  };

  const [estruturas, formadores, planos, grades, totalEstruturas] = await Promise.all([
    prisma.grupoFormacao.findMany({
      where,
      orderBy: { criadoEm: "desc" },
      omit: { imagemUrl: true },
      include: {
        formador: { select: { id: true, nome: true } },
        _count: { select: { inscricoesEspecificas: true } },
      },
    }),
    gestao
      ? prisma.usuario.findMany({
          where: { organizacaoId: user.organizacaoId, deletedAt: null, ativo: true },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
        })
      : Promise.resolve([]),
    gestao
      ? prisma.planoFormativo.findMany({
          where: { organizacaoId: user.organizacaoId },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
        })
      : Promise.resolve([]),
    gestao
      ? prisma.gradeFormativa.findMany({
          where: { organizacaoId: user.organizacaoId },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
        })
      : Promise.resolve([]),
    // Cota conta TODAS as estruturas da org (não só as do FC).
    prisma.grupoFormacao.count({ where: { organizacaoId: user.organizacaoId, tipo: "especifica" } }),
  ]);

  const limite = getLimits(org!.planoAssinatura).formacoesEspecificas;

  return (
    <FormacaoEspecificaClient
      userRole={user.role ?? "formador_comunitario"}
      isAdmin={isAdminOrAbove(user.role)}
      termo={org?.termoFormacaoEspecifica ?? "Formação Específica"}
      formadores={formadores}
      planos={planos}
      grades={grades}
      cotaUsada={totalEstruturas}
      cotaLimite={Number.isFinite(limite) ? limite : null}
      estruturas={estruturas.map((e) => ({
        id: e.id,
        nome: e.nome,
        categoria: e.categoriaEspecifica,
        localReuniao: e.localReuniao,
        formadorNome: e.formador?.nome ?? null,
        vigenciaInicio: e.vigenciaInicio?.toISOString() ?? null,
        vigenciaFim: e.vigenciaFim?.toISOString() ?? null,
        totalParticipantes: e._count.inscricoesEspecificas,
      }))}
    />
  );
}
