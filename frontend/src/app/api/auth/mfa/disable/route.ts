import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { findById, verifyPassword, updateUser } from "@/lib/users-store";
import { verifyTotpToken } from "@/lib/totp";
import { logAction, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { limparCodigosRecuperacao } from "@/lib/mfa-recovery";
import { revogarTodosDispositivos } from "@/lib/trusted-device";
import { mfaObrigatorio } from "@/types";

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

  if (!user.mfaEnabled) {
    return NextResponse.json({ error: "MFA não está ativo nesta conta" }, { status: 400 });
  }

  // MFA é obrigatório para gestão e super_admin: a própria pessoa não pode
  // desativá-lo (ficaria barrada pelo gate no próximo acesso). Só um reset de
  // admin — que força re-enrolamento — pode remover nesses papéis.
  if (mfaObrigatorio((session.user as { role?: string }).role)) {
    return NextResponse.json(
      { error: "A verificação em dois fatores é obrigatória para o seu perfil e não pode ser desativada." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => ({})) as { totp?: string; currentPassword?: string };

  if (!body.currentPassword || !user.passwordHash) {
    return NextResponse.json({ error: "Senha atual é obrigatória" }, { status: 400 });
  }
  if (!await verifyPassword(body.currentPassword, user.passwordHash)) {
    return NextResponse.json({ error: "Senha atual incorreta" }, { status: 400 });
  }

  if (!body.totp || typeof body.totp !== "string") {
    return NextResponse.json({ error: "Código TOTP é obrigatório" }, { status: 400 });
  }
  if (!user.mfaSecret || !await verifyTotpToken(body.totp, user.mfaSecret)) {
    return NextResponse.json({ error: "Código inválido" }, { status: 400 });
  }

  await updateUser(userId, { mfaEnabled: false, mfaSecret: undefined, organizacaoId });
  // Limpa a rede de segurança junto: códigos de recuperação e dispositivos
  // confiáveis não fazem sentido sem MFA ativo.
  await limparCodigosRecuperacao(userId);
  await revogarTodosDispositivos(userId);
  logAction("mfa_disabled", userId, getClientIp(request), {}, organizacaoId);

  return NextResponse.json({ ok: true });
}
