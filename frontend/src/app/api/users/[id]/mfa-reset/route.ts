import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { findById, updateUser } from "@/lib/users-store";
import { logAction, getClientIp, logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { isAdminOrAbove, isPerfilGestaoElevado, podeGerenciarGestao, SessionUser } from "@/lib/auth-helpers";
import { limparCodigosRecuperacao } from "@/lib/mfa-recovery";
import { revogarTodosDispositivos } from "@/lib/trusted-device";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Reset de MFA por administrador — rede de segurança quando um membro da gestão
 * perde o celular E os códigos de recuperação. Desativa o MFA e limpa secret,
 * códigos e dispositivos confiáveis do alvo. Se o papel do alvo exige MFA, o gate
 * o levará ao re-enrolamento no próximo acesso (não deixa a conta descoberta).
 *
 * Autorização espelha a edição de contas: Administrador/FG/Fundador podem resetar;
 * mas só Administrador/super_admin (podeGerenciarGestao) podem mexer em conta de
 * gestão elevada — impede um FG de resetar o MFA de um Administrador.
 */
export async function POST(request: Request, ctx: Ctx) {
  const session = await auth();
  const actor = session?.user as SessionUser | undefined;

  if (!actor?.id) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!isAdminOrAbove(actor.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  if (!actor.organizacaoId) return NextResponse.json({ error: "Sessão inválida" }, { status: 401 });

  const rl = await limiters.mutation(actor.id);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Muitas requisições. Tente novamente em breve." }, { status: 429 });
  }

  try {
    const { id } = await ctx.params;
    const target = await findById(id, actor.organizacaoId);
    if (!target) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });
    if ((target.perfil as string) === "super_admin") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }
    if (!podeGerenciarGestao(actor.role) && id !== actor.id && isPerfilGestaoElevado(target.perfil)) {
      return NextResponse.json({ error: "Sem permissão para gerir contas de gestão" }, { status: 403 });
    }
    if (!target.mfaEnabled) {
      return NextResponse.json({ error: "Este usuário não tem MFA ativo" }, { status: 400 });
    }

    await updateUser(id, {
      mfaEnabled: false,
      mfaSecret: undefined,
      mfaSecretExpiresAt: null,
      organizacaoId: actor.organizacaoId,
    });
    await limparCodigosRecuperacao(id);
    await revogarTodosDispositivos(id);
    logAction("mfa_reset_by_admin", actor.id, getClientIp(request), { targetUserId: id }, actor.organizacaoId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("users/[id]/mfa-reset POST", err);
    return NextResponse.json({ error: "Erro ao resetar MFA" }, { status: 500 });
  }
}
