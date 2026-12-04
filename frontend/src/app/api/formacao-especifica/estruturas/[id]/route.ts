import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { UpdateFormacaoEspecificaSchema, parseJson, isValidId } from "@/lib/schemas";
import { isGestao } from "@/lib/auth-helpers";
import { requireFormacaoEspecificaAccess } from "../../guard";

type Params = { params: Promise<{ id: string }> };

/** Busca a estrutura no tenant garantindo que é do tipo "especifica". */
async function findEstrutura(id: string, organizacaoId: string) {
  return prisma.grupoFormacao.findFirst({
    where: { id, organizacaoId, tipo: "especifica" },
    omit: { imagemUrl: true },
    include: {
      formador: { select: { id: true, nome: true } },
      plano: { select: { id: true, nome: true } },
      grade: { select: { id: true, nome: true } },
      _count: { select: { inscricoesEspecificas: true } },
    },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_comunitario" });
  if ("error" in guard) return guard.error;
  const { organizacaoId } = guard.access;

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    const estrutura = await findEstrutura(id, organizacaoId);
    if (!estrutura) return NextResponse.json({ error: "Formação específica não encontrada" }, { status: 404 });
    return NextResponse.json(estrutura);
  } catch (err) {
    logError("formacao-especifica [id] GET", err);
    return NextResponse.json({ error: "Falha ao carregar formação específica" }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_geral" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const rl = await limiters.mutation(user.id ?? getClientIp(request));
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Aguarde antes de tentar novamente." }, { status: 429 });

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    const existing = await prisma.grupoFormacao.findFirst({
      where: { id, organizacaoId, tipo: "especifica" },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: "Formação específica não encontrada" }, { status: 404 });

    const parsed = await parseJson(request, UpdateFormacaoEspecificaSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const body = parsed.data;

    if (body.formadorId) {
      const formador = await prisma.usuario.findFirst({
        where: { id: body.formadorId, organizacaoId, deletedAt: null },
      });
      if (!formador) return NextResponse.json({ error: "Formador não encontrado" }, { status: 404 });
    }

    await prisma.grupoFormacao.update({
      where: { id },
      data: {
        ...(body.nome !== undefined ? { nome: body.nome } : {}),
        ...(body.categoria !== undefined ? { categoriaEspecifica: body.categoria } : {}),
        ...(body.localReuniao !== undefined ? { localReuniao: body.localReuniao || null } : {}),
        ...(body.formadorId !== undefined ? { formadorId: body.formadorId || null } : {}),
        ...(body.planoId !== undefined ? { planoId: body.planoId || null } : {}),
        ...(body.gradeId !== undefined ? { gradeId: body.gradeId || null } : {}),
        ...(body.vigenciaInicio !== undefined ? { vigenciaInicio: body.vigenciaInicio ? new Date(body.vigenciaInicio) : null } : {}),
        ...(body.vigenciaFim !== undefined ? { vigenciaFim: body.vigenciaFim ? new Date(body.vigenciaFim) : null } : {}),
      },
    });

    const estrutura = await findEstrutura(id, organizacaoId);
    logAction("formacao_especifica_atualizada", user.id, getClientIp(request), { estruturaId: id }, organizacaoId);
    return NextResponse.json(estrutura);
  } catch (err) {
    logError("formacao-especifica [id] PATCH", err);
    return NextResponse.json({ error: "Falha ao atualizar formação específica" }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_geral" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const rl = await limiters.mutation(user.id ?? getClientIp(request));
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Aguarde antes de tentar novamente." }, { status: 429 });

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    const existing = await prisma.grupoFormacao.findFirst({
      where: { id, organizacaoId, tipo: "especifica" },
      select: { id: true },
    });
    if (!existing) return NextResponse.json({ error: "Formação específica não encontrada" }, { status: 404 });

    // Inscrições têm onDelete: Cascade — removidas junto. Agendamentos ficam com
    // grupoFormacaoId nulo (SetNull), preservando histórico de presença.
    await prisma.grupoFormacao.delete({ where: { id } });
    logAction("formacao_especifica_removida", user.id, getClientIp(request), { estruturaId: id }, organizacaoId);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    logError("formacao-especifica [id] DELETE", err);
    return NextResponse.json({ error: "Falha ao excluir formação específica" }, { status: 500 });
  }
}
