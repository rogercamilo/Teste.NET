import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { findById } from "@/lib/users-store";
import { verifyTotpToken } from "@/lib/totp";
import { regenerarCodigosRecuperacao } from "@/lib/mfa-recovery";
import { logAction, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";

/**
 * Regenera os códigos de recuperação do próprio usuário (invalida os antigos).
 * Exige o código TOTP atual — impede que uma sessão sequestrada rode os códigos
 * em silêncio. Devolve os novos códigos UMA vez.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const organizacaoId = (session.user as { organizacaoId?: string }).organizacaoId;
  if (!organizacaoId) return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });

  const rl = await limiters.mfa(userId);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Muitas tentativas. Aguarde antes de tentar novamente." }, { status: 429 });
  }

  const user = await findById(userId, organizacaoId);
  if (!user) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
  if (!user.mfaEnabled || !user.mfaSecret) {
    return NextResponse.json({ error: "MFA não está ativo nesta conta" }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as { totp?: string };
  if (!body.totp || typeof body.totp !== "string") {
    return NextResponse.json({ error: "Código TOTP é obrigatório" }, { status: 400 });
  }
  if (!(await verifyTotpToken(body.totp, user.mfaSecret))) {
    return NextResponse.json({ error: "Código inválido" }, { status: 400 });
  }

  const recoveryCodes = await regenerarCodigosRecuperacao(userId, organizacaoId);
  logAction("mfa_recovery_regenerated", userId, getClientIp(request), {}, organizacaoId);

  return NextResponse.json({ ok: true, recoveryCodes });
}
