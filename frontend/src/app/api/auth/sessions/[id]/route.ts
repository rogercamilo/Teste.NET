import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { revogarSessao } from "@/lib/sessions";
import { logAction, getClientIp } from "@/lib/audit-log";

/** Encerra uma sessão específica do próprio usuário (logout remoto daquele acesso). */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const organizacaoId = (session.user as { organizacaoId?: string }).organizacaoId;

  const { id } = await params;
  const ok = await revogarSessao(userId, id);
  if (!ok) return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 });

  logAction("session_revoked", userId, getClientIp(request), { sessionId: id }, organizacaoId);
  return NextResponse.json({ ok: true });
}
