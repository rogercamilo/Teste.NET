import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { SessionUser as SU } from "@/lib/auth-helpers";

/**
 * Feedback 👍/👎 de uma resposta do assistente. Atualiza o log da pergunta —
 * anti-IDOR: só o próprio tenant/usuário pode avaliar o próprio log (filtro por
 * organizacaoId). Alimenta o loop de melhoria do KB (via lacunas agregadas).
 */
export async function POST(request: Request) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const rl = await limiters.assistente(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Aguarde um instante." }, { status: 429 });

  try {
    const body = (await request.json().catch(() => ({}))) as { logId?: unknown; util?: unknown };
    const logId = typeof body.logId === "string" ? body.logId : "";
    if (!logId || typeof body.util !== "boolean") {
      return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
    }

    const r = await prisma.assistentePerguntaLog.updateMany({
      where: { id: logId, organizacaoId: user.organizacaoId, usuarioId: user.id ?? undefined },
      data: { avaliacao: body.util ? 1 : -1 },
    });
    if (r.count === 0) return NextResponse.json({ error: "Registro não encontrado." }, { status: 404 });

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("assistente feedback", err);
    return NextResponse.json({ error: "Falha ao registrar o feedback." }, { status: 500 });
  }
}
