import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { CreateFormacaoEspecificaSchema, parseJson } from "@/lib/schemas";
import { isGestao } from "@/lib/auth-helpers";
import { canAddFormacaoEspecifica } from "@/lib/plan-limits";
import { requireFormacaoEspecificaAccess } from "../guard";

export async function GET() {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_comunitario" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;

  try {
    // Gestão vê todas as estruturas da org; FC vê só as que coordena.
    const where = {
      organizacaoId,
      tipo: "especifica" as const,
      ...(isGestao(user.role) ? {} : { formadorId: user.id }),
    };
    const estruturas = await prisma.grupoFormacao.findMany({
      where,
      orderBy: { criadoEm: "desc" },
      omit: { imagemUrl: true },
      include: {
        formador: { select: { id: true, nome: true } },
        _count: { select: { inscricoesEspecificas: true } },
      },
    });
    return NextResponse.json(estruturas);
  } catch (err) {
    logError("formacao-especifica estruturas GET", err);
    return NextResponse.json({ error: "Falha ao carregar formações específicas" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_geral" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const rl = await limiters.mutation(user.id ?? getClientIp(request));
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Aguarde antes de tentar novamente." }, { status: 429 });

  try {
    const parsed = await parseJson(request, CreateFormacaoEspecificaSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const body = parsed.data;

    // Cota por plano: bloqueia com sinal distinto para o cliente escolher a
    // mensagem por papel (admin → contratar plano; demais → falar com o admin).
    const cota = await canAddFormacaoEspecifica(organizacaoId);
    if (!cota.allowed) {
      return NextResponse.json(
        { error: cota.reason, code: "QUOTA_REACHED", current: cota.current, limit: cota.limit },
        { status: 403 }
      );
    }

    if (body.formadorId) {
      const formador = await prisma.usuario.findFirst({
        where: { id: body.formadorId, organizacaoId, deletedAt: null },
      });
      if (!formador) return NextResponse.json({ error: "Formador não encontrado" }, { status: 404 });
    }

    const estrutura = await prisma.grupoFormacao.create({
      data: {
        organizacaoId,
        nome: body.nome,
        localReuniao: body.localReuniao ?? null,
        tipo: "especifica",
        categoriaEspecifica: body.categoria ?? null,
        nivelFormativo: null,
        formadorId: body.formadorId ?? null,
        planoId: body.planoId ?? null,
        gradeId: body.gradeId ?? null,
        vigenciaInicio: body.vigenciaInicio ? new Date(body.vigenciaInicio) : new Date(),
        vigenciaFim: body.vigenciaFim ? new Date(body.vigenciaFim) : null,
      },
      omit: { imagemUrl: true },
    });

    logAction("formacao_especifica_criada", user.id, getClientIp(request), { estruturaId: estrutura.id, nome: estrutura.nome }, organizacaoId);
    return NextResponse.json(estrutura, { status: 201 });
  } catch (err) {
    logError("formacao-especifica estruturas POST", err);
    return NextResponse.json({ error: "Falha ao criar formação específica" }, { status: 500 });
  }
}
