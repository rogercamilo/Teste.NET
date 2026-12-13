import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { revogarDispositivo } from "@/lib/trusted-device";
import { logAction, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";

/**
 * Revoga um dispositivo confiável do PRÓPRIO usuário (o helper só apaga linhas
 * cujo usuarioId bate — sem risco cross-usuário). O próximo login nesse aparelho
 * voltará a exigir o 2º fator.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });

  const userId = (session.user as { id: string }).id;
  const organizacaoId = (session.user as { organizacaoId?: string }).organizacaoId;
  if (!organizacaoId) return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });

  const rl = await limiters.mfa(userId);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Muitas tentativas. Aguarde antes de tentar novamente." }, { status: 429 });
  }

  const { id } = await params;
  const ok = await revogarDispositivo(userId, id);
  if (!ok) return NextResponse.json({ error: "Dispositivo não encontrado" }, { status: 404 });

  logAction("mfa_trusted_device_revoked", userId, getClientIp(request), { deviceId: id }, organizacaoId);
  return NextResponse.json({ ok: true });
}
