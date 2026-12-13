import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

/**
 * Histórico de acessos do PRÓPRIO usuário (aba Segurança): últimos eventos de
 * login do AuditLog — sucessos, falhas, bloqueios e uso de código de recuperação.
 * O IP já é guardado anonimizado pelo logAction (último octeto mascarado).
 */
const ACOES_LOGIN = ["login_success", "login_failure", "login_blocked", "mfa_recovery_used"] as const;

export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const organizacaoId = (session.user as { organizacaoId?: string }).organizacaoId;

  const eventos = await prisma.auditLog.findMany({
    where: {
      usuarioId: userId,
      ...(organizacaoId ? { organizacaoId } : {}),
      acao: { in: [...ACOES_LOGIN] },
    },
    orderBy: { criadoEm: "desc" },
    take: 15,
    select: { acao: true, ip: true, criadoEm: true },
  });

  return NextResponse.json({ eventos });
}
