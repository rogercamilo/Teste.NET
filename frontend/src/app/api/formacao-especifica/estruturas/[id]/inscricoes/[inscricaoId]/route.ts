import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { isValidId } from "@/lib/schemas";
import { isGestao } from "@/lib/auth-helpers";
import { requireFormacaoEspecificaAccess } from "../../../../guard";

type Params = { params: Promise<{ id: string; inscricaoId: string }> };

/**
 * Remove uma inscrição (desvincula o participante da formação específica). NÃO
 * exclui o Formando — avulsos criados por aqui permanecem na org até exclusão
 * explícita em Formandos. Vínculo paralelo: remover daqui não afeta morada/turma.
 */
export async function DELETE(request: Request, { params }: Params) {
  const guard = await requireFormacaoEspecificaAccess({ minPapel: "formador_geral" });
  if ("error" in guard) return guard.error;
  const { user, organizacaoId } = guard.access;
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  const rl = await limiters.mutation(user.id ?? getClientIp(request));
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Aguarde antes de tentar novamente." }, { status: 429 });

  const { id, inscricaoId } = await params;
  if (!isValidId(id) || !isValidId(inscricaoId)) return NextResponse.json({ error: "Não encontrada" }, { status: 404 });

  try {
    // Escopo anti-IDOR: a inscrição precisa ser desta estrutura E deste tenant.
    const inscricao = await prisma.inscricaoFormacaoEspecifica.findFirst({
      where: { id: inscricaoId, estruturaId: id, organizacaoId },
      select: { id: true, formandoId: true },
    });
    if (!inscricao) return NextResponse.json({ error: "Inscrição não encontrada" }, { status: 404 });

    await prisma.inscricaoFormacaoEspecifica.delete({ where: { id: inscricao.id } });
    logAction("formacao_especifica_inscricao_removida", user.id, getClientIp(request), { estruturaId: id, formandoId: inscricao.formandoId }, organizacaoId);
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    logError("formacao-especifica inscricao DELETE", err);
    return NextResponse.json({ error: "Falha ao remover inscrição" }, { status: 500 });
  }
}
