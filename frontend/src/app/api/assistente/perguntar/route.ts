import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { hasVocacionalAccess } from "@/types";
import type { TipoOrganizacao, PerfilUsuario } from "@/types";
import { aplicarTokens, type AjudaTermos } from "@/lib/ajuda/conteudo";
import { buscarArtigos } from "@/lib/assistente/busca";
import { canonizarTermos, decidirResposta, normalizarPergunta } from "@/lib/assistente/ranking";
import { executarFerramenta } from "@/lib/assistente/ferramentas";
import { acharPorNome } from "@/lib/assistente/intents-dados";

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
      grupoFormacao: org?.termoGrupoFormacao?.trim() || "Grupo de Formação",
      formando: org?.termoFormando?.trim() || "Formando",
      formacaoEspecifica: org?.termoFormacaoEspecifica?.trim() || "Formação Específica",
    };

    const modulosAtivos: string[] = [];
    if (hasVocacionalAccess(org?.tipoOrganizacao as TipoOrganizacao | null | undefined, org?.vocacionalHabilitado)) {
      modulosAtivos.push("vocacional");
    }
    if (org?.formacaoEspecificaHabilitado) modulosAtivos.push("formacao_especifica");

    const perfilUser = (user.role ?? "formador_comunitario") as PerfilUsuario;

    // ── Roteamento por ENTIDADE (determinístico, sem LLM): se a pergunta cita o
    // NOME de uma morada real do tenant (só a gestão enxerga moradas por nome),
    // responde o detalhe direto. Senão, a intent de detalhe fica FORA da busca
    // normal — não "rouba" perguntas genéricas sobre moradas.
    if (perfilUser === "formador_geral" || perfilUser === "administrador" || perfilUser === "fundador") {
      const moradas = await prisma.grupoFormacao.findMany({
        where: { organizacaoId: user.organizacaoId, ativo: true },
        select: { nome: true },
      });
      if (acharPorNome(pergunta, moradas)) {
        const r = await executarFerramenta(
          "detalhe_morada",
          { organizacaoId: user.organizacaoId, usuarioId: user.id ?? null, perfil: perfilUser, grupoFormacaoId: user.grupoFormacaoId ?? null },
          termos,
          pergunta,
        );
        const logEnt = await prisma.assistentePerguntaLog.create({
          data: {
            organizacaoId: user.organizacaoId,
            usuarioId: user.id ?? null,
            perguntaCrua: pergunta,
            perguntaNormalizada: normalizarPergunta(pergunta),
            artigoSlug: "intent-detalhe_morada",
            score: 99,
            casou: true,
          },
          select: { id: true },
        });
        const respEnt = r
          ? { slug: "intent-detalhe_morada", titulo: "Detalhe da morada", corpo: r.texto, deepLink: r.deepLink }
          : null;
        return NextResponse.json({ confianca: "alta", casou: true, logId: logEnt.id, resposta: respEnt, sugestoes: [] });
      }
    }

    // Canoniza os termos do tenant (ex.: "célula" → "morada") p/ casar com o KB.
    const consulta = canonizarTermos(pergunta, termos);
    // `detalhe_morada` só entra por roteamento de entidade (acima); fora dele não
    // compete na busca normal.
    const resultados = (await buscarArtigos(consulta, { modulosAtivos })).filter(
      (r) => r.intentId !== "detalhe_morada",
    );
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

    let resposta: { slug: string; titulo: string; corpo: string; deepLink: string | null } | null = null;
    if (decisao.principal) {
      const p = decisao.principal;
      if (p.tipo === "intent_dado" && p.intentId) {
        // Intenção de dado: executa pelo GATEWAY (escopo + papel + loader). O texto
        // já vem humano e com a terminologia do tenant aplicada.
        const r = await executarFerramenta(
          p.intentId,
          {
            organizacaoId: user.organizacaoId,
            usuarioId: user.id ?? null,
            perfil: (user.role ?? "formador_comunitario") as PerfilUsuario,
            grupoFormacaoId: user.grupoFormacaoId ?? null,
          },
          termos,
          pergunta,
        );
        resposta = r
          ? { slug: p.slug, titulo: aplicarTokens(p.titulo, termos), corpo: r.texto, deepLink: r.deepLink }
          : { slug: p.slug, titulo: aplicarTokens(p.titulo, termos), corpo: aplicarTokens(p.corpo, termos), deepLink: p.deepLink };
      } else {
        resposta = {
          slug: p.slug,
          titulo: aplicarTokens(p.titulo, termos),
          corpo: aplicarTokens(p.corpo, termos),
          deepLink: p.deepLink,
        };
      }
    }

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
