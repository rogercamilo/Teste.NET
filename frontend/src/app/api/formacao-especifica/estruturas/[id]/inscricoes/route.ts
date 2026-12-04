import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { InscricaoEspecificaSchema, parseJson, isValidId } from "@/lib/schemas";
import { isGestao } from "@/lib/auth-helpers";
import { canAddUser, notifyAvancadoLimitIfNeeded } from "@/lib/plan-limits";
import { requireFormacaoEspecificaAccess } from "../../../guard";

type Params = { params: Promise<{ id: string }> };

/** Garante que a estrutura existe no tenant e é do tipo "especifica". */
async function assertEstrutura(id: string, organizacaoId: string) {
  return prisma.grupoFormacao.findFirst({
    where: { id, organizacaoId, tipo: "especifica" },
    select: { id: true },
  });
}

export async function GET(_request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_comunitario" });
  if ("error" in guard) return guard.error;
  const { organizacaoId } = guard.access;

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    if (!(await assertEstrutura(id, organizacaoId))) {
      return NextResponse.json({ error: "Formação específica não encontrada" }, { status: 404 });
    }
    const inscricoes = await prisma.inscricaoFormacaoEspecifica.findMany({
      where: { estruturaId: id, organizacaoId },
      orderBy: { dataInscricao: "desc" },
      include: {
        formando: { select: { id: true, nome: true, email: true, telefone: true, ativo: true } },
      },
    });
    return NextResponse.json(inscricoes);
  } catch (err) {
    logError("formacao-especifica inscricoes GET", err);
    return NextResponse.json({ error: "Falha ao carregar inscrições" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_geral" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const rl = await limiters.mutation(user.id ?? getClientIp(request));
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Aguarde antes de tentar novamente." }, { status: 429 });

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    if (!(await assertEstrutura(id, organizacaoId))) {
      return NextResponse.json({ error: "Formação específica não encontrada" }, { status: 404 });
    }

    const parsed = await parseJson(request, InscricaoEspecificaSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const body = parsed.data;

    let formandoId: string;

    if (body.formandoId) {
      // Formando existente (inclusive vocacionado/membro — participação em paralelo).
      const formando = await prisma.formando.findFirst({
        where: { id: body.formandoId, organizacaoId, deletedAt: null },
        select: { id: true },
      });
      if (!formando) return NextResponse.json({ error: "Formando não encontrado" }, { status: 404 });
      formandoId = formando.id;
    } else {
      // Participante avulso → cria um Formando mínimo. Conta na cota de usuários.
      const cota = await canAddUser(organizacaoId);
      if (!cota.allowed) {
        notifyAvancadoLimitIfNeeded(organizacaoId, "usuarios");
        return NextResponse.json({ error: cota.reason, code: "USER_QUOTA_REACHED" }, { status: 403 });
      }
      const novo = body.novo!;
      const formando = await prisma.formando.create({
        data: {
          organizacaoId,
          nome: novo.nome,
          estadoCivil: "solteiro",
          modalidade: "presencial",
          nivelFormativo: "pre-discipulado",
          dataIngresso: new Date(),
          telefone: novo.telefone ?? "",
          email: novo.email ?? "",
          tokenAssinatura: crypto.randomBytes(32).toString("hex"),
        },
        select: { id: true },
      });
      formandoId = formando.id;
    }

    // Idempotente: @@unique([estruturaId, formandoId]) evita duplicata.
    const existing = await prisma.inscricaoFormacaoEspecifica.findUnique({
      where: { estruturaId_formandoId: { estruturaId: id, formandoId } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: "Participante já inscrito nesta formação" }, { status: 409 });
    }

    const inscricao = await prisma.inscricaoFormacaoEspecifica.create({
      data: { organizacaoId, estruturaId: id, formandoId },
      include: { formando: { select: { id: true, nome: true, email: true, telefone: true, ativo: true } } },
    });

    logAction("formacao_especifica_inscricao_criada", user.id, getClientIp(request), { estruturaId: id, formandoId }, organizacaoId);
    return NextResponse.json(inscricao, { status: 201 });
  } catch (err) {
    logError("formacao-especifica inscricoes POST", err);
    return NextResponse.json({ error: "Falha ao inscrever participante" }, { status: 500 });
  }
}
