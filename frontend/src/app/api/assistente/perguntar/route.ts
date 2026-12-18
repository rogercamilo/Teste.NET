import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { hasVocacionalAccess } from "@/types";
import type { TipoOrganizacao } from "@/types";
import { aplicarTokens, type AjudaTermos } from "@/lib/ajuda/conteudo";
import { buscarArtigos } from "@/lib/assistente/busca";
import { canonizarTermos, decidirResposta, normalizarPergunta } from "@/lib/assistente/ranking";

const MAX_PERGUNTA = 500;

/**
 * Assistente de ajuda (Fase 1, sem LLM): recebe a pergunta, recupera o melhor
 * artigo do KB (FTS + trigram) e devolve a resposta OU um fallback. Grava o log
 * da pergunta ESCOPADO AO TENANT (plano de dados do tenant; nunca sobe cru para o
 * plano global). A substituição de tokens pela terminologia do tenant é feita
 * aqui (o servidor já tem os termos), devolvendo texto pronto para exibir.
 */
export async function POST(request: Request) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const rl = await limiters.assistente(user.id ?? "unknown");
  if (!rl.allowed) {
    return NextResponse.json({ error: "Muitas perguntas em sequência. Aguarde um instante." }, { status: 429 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { pergunta?: unknown };
    const pergunta = typeof body.pergunta === "string" ? body.pergunta.trim() : "";
    if (!pergunta) return NextResponse.json({ error: "Pergunta vazia." }, { status: 400 });
    if (pergunta.length > MAX_PERGUNTA) {
      return NextResponse.json({ error: "Pergunta muito longa." }, { status: 400 });
    }

    const org = await prisma.organizacao.findUnique({
      where: { id: user.organizacaoId },
      select: {
        termoGrupoFormacao: true,
        termoFormando: true,
        termoFormacaoEspecifica: true,
        tipoOrganizacao: true,
        vocacionalHabilitado: true,
        formacaoEspecificaHabilitado: true,
      },
    });

    const termos: AjudaTermos = {
      grupoFormacao: org?.termoGrupoFormacao?.trim() || "Morada",
      formando: org?.termoFormando?.trim() || "Formando",
      formacaoEspecifica: org?.termoFormacaoEspecifica?.trim() || "Formação Específica",
    };

    const modulosAtivos: string[] = [];
    if (hasVocacionalAccess(org?.tipoOrganizacao as TipoOrganizacao | null | undefined, org?.vocacionalHabilitado)) {
      modulosAtivos.push("vocacional");
    }
    if (org?.formacaoEspecificaHabilitado) modulosAtivos.push("formacao_especifica");

    // Canoniza os termos do tenant (ex.: "célula" → "morada") p/ casar com o KB.
    const consulta = canonizarTermos(pergunta, termos);
    const resultados = await buscarArtigos(consulta, { modulosAtivos });
    const decisao = decidirResposta(resultados);

    // Log tenant-scoped (plano do tenant). A pergunta crua fica AQUI, nunca sobe
    // crua para o plano global — ver lib/assistente/lacunas.ts.
    const log = await prisma.assistentePerguntaLog.create({
      data: {
        organizacaoId: user.organizacaoId,
        usuarioId: user.id ?? null,
        perguntaCrua: pergunta,
        perguntaNormalizada: normalizarPergunta(pergunta),
        artigoSlug: decisao.principal?.slug ?? resultados[0]?.slug ?? null,
        score: decisao.principal?.score ?? resultados[0]?.score ?? 0,
        casou: decisao.casou,
      },
      select: { id: true },
    });

    const resposta = decisao.principal
      ? {
          slug: decisao.principal.slug,
          titulo: aplicarTokens(decisao.principal.titulo, termos),
          corpo: aplicarTokens(decisao.principal.corpo, termos),
          deepLink: decisao.principal.deepLink,
        }
      : null;

    const sugestoes = decisao.relacionados.map((r) => ({
      slug: r.slug,
      titulo: aplicarTokens(r.titulo, termos),
      deepLink: r.deepLink,
    }));

    return NextResponse.json({ confianca: decisao.confianca, casou: decisao.casou, logId: log.id, resposta, sugestoes });
  } catch (err) {
    logError("assistente perguntar", err);
    return NextResponse.json({ error: "Falha ao consultar o assistente." }, { status: 500 });
  }
}
