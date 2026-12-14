import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logAction, getClientIp, logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { isValidId } from "@/lib/schemas";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { podeEditarCaminho } from "@/lib/caminho-formativo";
import { criarNotificacao } from "@/lib/notificacoes";

type Params = { params: Promise<{ id: string }> };

/**
 * Vínculo da GRADE formativa a um GRUPO (ferramenta "Caminho formativo" do
 * dashboard). Escrita ESTREITA: só altera `grupo.gradeId`. Gate próprio = FG + FP
 * (ver podeEditarCaminho) — mais restrito que o PUT geral de grupo. Aceita grade
 * ativa OU inativa, da própria organização ou global. `gradeId: null` desvincula.
 */
export async function PUT(request: Request, { params }: Params) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!podeEditarCaminho(user.role)) {
    return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  }

  const rl = await limiters.mutation(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Tente novamente em breve." }, { status: 429 });

  const { id } = await params;
  if (!isValidId(id)) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

  let body: { gradeId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }
  const gradeId = body.gradeId;
  if (gradeId !== null && (typeof gradeId !== "string" || !isValidId(gradeId))) {
    return NextResponse.json({ error: "gradeId inválido" }, { status: 400 });
  }

  try {
    // Posse do grupo no tenant (anti-IDOR).
    const grupo = await prisma.grupoFormacao.findFirst({
      where: { id, organizacaoId: user.organizacaoId },
      select: { id: true, gradeId: true, formadorId: true },
    });
    if (!grupo) return NextResponse.json({ error: "Não encontrado" }, { status: 404 });

    // A grade precisa existir e pertencer ao tenant OU ser global (anti-IDOR).
    if (gradeId) {
      const grade = await prisma.gradeFormativa.findFirst({
        where: { id: gradeId, OR: [{ organizacaoId: user.organizacaoId }, { isGlobal: true }] },
        select: { id: true },
      });
      if (!grade) return NextResponse.json({ error: "Grade não encontrada" }, { status: 404 });
    }

    if ((grupo.gradeId ?? null) === (gradeId ?? null)) {
      return NextResponse.json({ ok: true, gradeId: gradeId ?? null });
    }

    await prisma.grupoFormacao.update({ where: { id }, data: { gradeId: gradeId ?? null } });
    logAction("grupo_formacao_updated", user.id, getClientIp(request), { id, gradeId: gradeId ?? null, via: "caminho-formativo" }, user.organizacaoId);

    // Notifica o FC do grupo quando uma grade é atribuída/trocada (não ao desvincular).
    if (gradeId && grupo.formadorId) {
      criarNotificacao({
        organizacaoId: user.organizacaoId,
        destinatarioId: grupo.formadorId,
        tipo: "grade_atribuida",
        titulo: "Grade formativa atribuída ao seu grupo",
        corpo: "Uma nova grade formativa foi associada ao seu grupo de formação.",
        linkAcao: `/grupos-formacao/${id}`,
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, gradeId: gradeId ?? null });
  } catch (err) {
    logError("grupos-formacao/[id]/grade PUT", err);
    return NextResponse.json({ error: "Falha ao vincular grade" }, { status: 500 });
  }
}
