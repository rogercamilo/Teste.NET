import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { criarNotificacao } from "@/lib/notificacoes";

const protocolo = (n: number) => `#${String(n).padStart(6, "0")}`;

type Params = { params: Promise<{ id: string }> };

const STATUS = ["aberto", "em_andamento", "resolvido"] as const;
type Status = (typeof STATUS)[number];

/**
 * Gestão de um chamado de suporte pelo SUPER-ADMIN (plano da plataforma — vê
 * chamados de todos os tenants). Permite mudar o status e registrar a resposta.
 */
export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user || user.role !== "super_admin") return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const rl = await limiters.mutation(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições." }, { status: 429 });

  const { id } = await params;

  try {
    const body = (await request.json().catch(() => ({}))) as { status?: unknown; respostaSuporte?: unknown };
    const data: { status?: Status; respostaSuporte?: string | null; respondidoEm?: Date } = {};

    if (typeof body.status === "string" && STATUS.includes(body.status as Status)) {
      data.status = body.status as Status;
    }
    if (typeof body.respostaSuporte === "string") {
      const r = body.respostaSuporte.trim();
      data.respostaSuporte = r || null;
      if (r) data.respondidoEm = new Date();
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "Nada para atualizar." }, { status: 400 });
    }

    const existing = await prisma.chamadoSuporte.findUnique({
      where: { id },
      select: { id: true, organizacaoId: true, usuarioId: true, numero: true, assunto: true },
    });
    if (!existing) return NextResponse.json({ error: "Chamado não encontrado." }, { status: 404 });

    await prisma.chamadoSuporte.update({ where: { id }, data });

    // Avisa o usuário (in-app) quando o suporte responde ou resolve o chamado.
    const respondeu = typeof data.respostaSuporte === "string" && data.respostaSuporte.length > 0;
    const resolveu = data.status === "resolvido";
    if (existing.usuarioId && (respondeu || resolveu)) {
      await criarNotificacao({
        organizacaoId: existing.organizacaoId,
        destinatarioId: existing.usuarioId,
        tipo: "chamado_respondido",
        titulo: resolveu && !respondeu ? "Chamado resolvido" : "Resposta do suporte",
        corpo: `Seu chamado ${protocolo(existing.numero)} — ${existing.assunto} — teve uma atualização.`,
        linkAcao: "/mira",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("super-admin suporte PATCH", err);
    return NextResponse.json({ error: "Falha ao atualizar o chamado." }, { status: 500 });
  }
}
