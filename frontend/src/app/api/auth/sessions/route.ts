import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { listarSessoes, revogarOutrasSessoes } from "@/lib/sessions";
import { logAction, getClientIp } from "@/lib/audit-log";

/** Lista as sessões ativas do próprio usuário, marcando a atual (sid da sessão). */
export async function GET() {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const sidAtual = (session.user as { sid?: string }).sid;

  const sessoes = (await listarSessoes(userId)).map((s) => ({ ...s, atual: s.id === sidAtual }));
  return NextResponse.json({ sessoes });
}

/** Encerra TODAS as outras sessões (mantém a atual). */
export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const organizacaoId = (session.user as { organizacaoId?: string }).organizacaoId;
  const sidAtual = (session.user as { sid?: string }).sid;
  if (!sidAtual) return NextResponse.json({ error: "Sessão sem identificador" }, { status: 400 });

  const count = await revogarOutrasSessoes(userId, sidAtual);
  logAction("session_revoked_others", userId, getClientIp(request), { count }, organizacaoId);
  return NextResponse.json({ ok: true, count });
}
