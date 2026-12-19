/**
 * Gateway de execução da Mira (camada HARNESS) — SERVER-ONLY. Único ponto por onde
 * uma "intenção de dado" é executada. Centraliza:
 *  1. gate de PAPEL (o perfil pode usar esta ferramenta?);
 *  2. execução ESCOPADA (chama `getDashboardData` com a sessão — mesmo cálculo e
 *     escopo do dashboard; a Mira NUNCA faz query crua);
 *  3. segunda checagem por presença de campo (o dado só existe para o perfil certo).
 *
 * É esta camada que torna seguro plugar, na Fase 2, um agente LLM: ele chamará
 * `executarFerramenta` (as mesmas ferramentas), nunca o banco direto.
 */
import { getDashboardData } from "@/lib/dashboard-data";
import { getIntentDado } from "@/lib/assistente/intents-dados";
import type { AjudaTermos } from "@/lib/ajuda/conteudo";
import type { PerfilUsuario } from "@/types";

export interface FerramentaCtx {
  organizacaoId: string;
  usuarioId: string | null;
  perfil: PerfilUsuario;
  grupoFormacaoId: string | null;
}

export interface RespostaFerramenta {
  ok: boolean;
  texto: string;
  deepLink: string | null;
  /** true quando o perfil não tem acesso àquele dado (resposta de escopo, sem dado). */
  acessoNegado?: boolean;
}

const PERFIL_LABEL: Record<string, string> = {
  formador_comunitario: "Formador Comunitário (com Morada)",
  formador_geral: "Formador Geral",
  administrador: "Administrador",
  fundador: "Fundador",
  formador_pedagogico: "Formador Pedagógico",
};

function alvoLabel(papeis: PerfilUsuario[]): string {
  if (papeis.includes("formador_comunitario") && papeis.length > 1) return "formadores com Morada e gestão";
  if (papeis.includes("formador_comunitario")) return PERFIL_LABEL.formador_comunitario;
  return "a gestão da comunidade";
}

/**
 * Executa uma intenção de dado de forma escopada e segura. Retorna `null` se o id
 * não existe (deixa o chamador tratar como artigo/fallback).
 */
export async function executarFerramenta(
  intentId: string,
  ctx: FerramentaCtx,
  termos: AjudaTermos,
  pergunta: string,
): Promise<RespostaFerramenta | null> {
  const intent = getIntentDado(intentId);
  if (!intent) return null;

  // 1. Gate de papel (acesso).
  if (!intent.papeis.includes(ctx.perfil)) {
    return {
      ok: false,
      acessoNegado: true,
      texto: `Essa informação fica disponível para ${alvoLabel(intent.papeis)}. Com o seu perfil não consigo mostrá-la.`,
      deepLink: null,
    };
  }

  // 2. Execução ESCOPADA (mesmo loader/escopo do dashboard).
  const stats = await getDashboardData(ctx.organizacaoId, ctx.grupoFormacaoId, ctx.usuarioId, ctx.perfil);

  // 3. Apresentador puro; null = campo ausente p/ este perfil (defesa em profundidade).
  //    `pergunta` habilita extração de entidade (ex.: nome da morada).
  const r = intent.responder(stats, termos, ctx.perfil, pergunta);
  if (!r) {
    return {
      ok: false,
      acessoNegado: true,
      texto: `Essa informação fica disponível para ${alvoLabel(intent.papeis)}.`,
      deepLink: null,
    };
  }

  return { ok: true, texto: r.texto, deepLink: r.deepLink };
}
