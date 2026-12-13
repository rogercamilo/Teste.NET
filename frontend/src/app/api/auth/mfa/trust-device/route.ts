import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { findById } from "@/lib/users-store";
import { logAction, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { criarDispositivoConfiavel, TRUSTED_COOKIE, TRUSTED_TTL_DIAS } from "@/lib/trusted-device";

/**
 * Marca o navegador atual como dispositivo confiável — chamado pelo cliente logo
 * após um login com MFA verificado, quando a pessoa marcou "lembrar deste
 * aparelho". Define um cookie httpOnly com um token opaco (hash no banco) por
 * TRUSTED_TTL_DIAS; nos próximos logins o 2º fator é dispensado neste aparelho.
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
  // Só faz sentido confiar no aparelho se o MFA está ativo nesta conta.
  if (!user.mfaEnabled) {
    return NextResponse.json({ error: "MFA não está ativo nesta conta" }, { status: 400 });
  }

  const { token, expiresAt } = await criarDispositivoConfiavel(
    userId,
    organizacaoId,
    request.headers.get("user-agent"),
  );
  logAction("mfa_trusted_device_added", userId, getClientIp(request), {}, organizacaoId);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(TRUSTED_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
    maxAge: TRUSTED_TTL_DIAS * 24 * 60 * 60,
  });
  return res;
}
