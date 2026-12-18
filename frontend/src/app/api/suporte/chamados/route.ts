import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { getUserName } from "@/lib/current-user";

const CATEGORIAS = ["bug", "duvida", "sugestao"] as const;
type Categoria = (typeof CATEGORIAS)[number];

/**
 * Chamados de suporte abertos pelo usuário na página da Mira IA. Escopados ao
 * TENANT. POST abre um chamado; GET lista os chamados do próprio usuário (para
 * acompanhar status/resposta). Gestão dos chamados = área de Suporte do super-admin.
 */
export async function POST(request: Request) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const rl = await limiters.mutation(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Tente novamente em breve." }, { status: 429 });

  try {
    const body = (await request.json().catch(() => ({}))) as {
      categoria?: unknown;
      assunto?: unknown;
      descricao?: unknown;
      paginaOrigem?: unknown;
    };
    const categoria: Categoria = CATEGORIAS.includes(body.categoria as Categoria)
      ? (body.categoria as Categoria)
      : "duvida";
    const assunto = typeof body.assunto === "string" ? body.assunto.trim() : "";
    const descricao = typeof body.descricao === "string" ? body.descricao.trim() : "";
    const paginaOrigem = typeof body.paginaOrigem === "string" ? body.paginaOrigem.slice(0, 300) : null;
    if (!assunto || assunto.length > 140) return NextResponse.json({ error: "Assunto inválido." }, { status: 400 });
    if (!descricao || descricao.length > 4000) return NextResponse.json({ error: "Descrição inválida." }, { status: 400 });

    const nome = (await getUserName(user.id)) ?? user.name ?? "Usuário";
    const email = user.email ?? "";

    const chamado = await prisma.chamadoSuporte.create({
      data: {
        organizacaoId: user.organizacaoId,
        usuarioId: user.id ?? null,
        nome,
        email,
        categoria,
        assunto,
        descricao,
        paginaOrigem,
      },
      select: { id: true, numero: true, criadoEm: true },
    });

    return NextResponse.json({ ok: true, id: chamado.id, numero: chamado.numero, criadoEm: chamado.criadoEm });
  } catch (err) {
    logError("suporte chamado POST", err);
    return NextResponse.json({ error: "Falha ao abrir o chamado." }, { status: 500 });
  }
}

export async function GET() {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const chamados = await prisma.chamadoSuporte.findMany({
      where: { organizacaoId: user.organizacaoId, usuarioId: user.id ?? undefined },
      select: {
        id: true,
        numero: true,
        categoria: true,
        assunto: true,
        status: true,
        respostaSuporte: true,
        respondidoEm: true,
        criadoEm: true,
      },
      orderBy: { criadoEm: "desc" },
      take: 50,
    });
    return NextResponse.json({ chamados });
  } catch (err) {
    logError("suporte chamado GET", err);
    return NextResponse.json({ error: "Falha ao carregar os chamados." }, { status: 500 });
  }
}
