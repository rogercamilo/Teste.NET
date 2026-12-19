/**
 * Núcleo PURO do assistente (sem Prisma, sem React) — testável e importável no
 * cliente. Trata: normalização da pergunta, canonização de termos do tenant para
 * os termos padrão do KB, limiar de confiança e decisão resposta × fallback.
 * O loader de banco (FTS/trigram) fica em `busca.ts`.
 */
import type { AjudaTermos } from "@/lib/ajuda/conteudo";

export interface ArtigoResultado {
  slug: string;
  secao: string;
  titulo: string; // mantém tokens — substituídos na exibição
  corpo: string; // mantém tokens
  deepLink: string | null;
  gatedModulo: string | null;
  tipo: string; // "artigo" | "intent_dado"
  intentId: string | null; // ferramenta a executar quando tipo = intent_dado
  rankFts: number; // relevância do full-text search (ts_rank, crédito parcial)
  sim: number; // word_similarity (trigram) — tolera erro de digitação
  score: number; // combinado (rankFts*5 + sim) — ordenação e confiança
}

/**
 * Limiares por SCORE (rankFts*5 + word_similarity). Calibrados contra o KB
 * (ver scripts/.calibra-mira.mjs): matches corretos fortes pontuam ~0.9–3; fracos
 * ~0.3–0.8; sem relação não retornam (filtrados no SQL). NÃO usamos o booleano
 * `@@` como sinal: com plainto_tsquery ele exige TODOS os termos (AND), então
 * qualquer palavra extra da pergunta derruba o match — estrito demais.
 */
export const LIMIAR_ALTA = 0.7;
/** Abaixo da alta mas com sinal → candidato PLAUSÍVEL: a Mira confirma. */
export const LIMIAR_MEDIA = 0.3;
/** Alias retrocompatível. */
export const LIMIAR_RESPOSTA = LIMIAR_ALTA;

/** Normaliza a pergunta (trim, colapsa espaços, minúsculas) — p/ log e consulta. */
export function normalizarPergunta(q: string): string {
  return q.trim().replace(/\s+/g, " ").toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Reescreve a pergunta trocando os TERMOS do tenant pelos termos PADRÃO do KB
 * (ex.: "célula" → "morada"), para a busca casar com o texto indexado (que usa os
 * padrões). Faz plural simples (+s) antes do singular; case-insensitive.
 */
export function canonizarTermos(q: string, termos: AjudaTermos): string {
  const pares: [string, string][] = [
    [termos.grupoFormacao, "Morada"],
    [termos.formando, "Formando"],
    [termos.formacaoEspecifica, "Formação Específica"],
  ];
  let out = q;
  for (const [tenantTermo, padrao] of pares) {
    const t = tenantTermo?.trim();
    if (!t || t.toLowerCase() === padrao.toLowerCase()) continue;
    const trocas: [string, string][] = [
      [`${t}s`, `${padrao}s`],
      [t, padrao],
    ];
    for (const [de, para] of trocas) {
      out = out.replace(new RegExp(escapeRegExp(de), "gi"), para);
    }
  }
  return out;
}

/** Nível de confiança da resposta. */
export type Confianca = "alta" | "media" | "baixa";

export interface DecisaoResposta {
  confianca: Confianca;
  /** true só quando confiança ALTA (responde direto). Retrocompat. */
  casou: boolean;
  principal: ArtigoResultado | null;
  relacionados: ArtigoResultado[];
}

/**
 * Decide o nível de confiança a partir dos resultados ordenados:
 *  - ALTA: houve casamento de FTS (rankFts>0) E score ≥ LIMIAR_ALTA → responde.
 *  - MÉDIA: algum sinal (score ≥ LIMIAR_MEDIA) mas sem FTS forte → CONFIRMA
 *    ("você quer saber sobre X?") em vez de afirmar algo possivelmente errado.
 *  - BAIXA: sem sinal suficiente → fallback (oferece os melhores como sugestão).
 */
export function decidirResposta(resultados: ArtigoResultado[]): DecisaoResposta {
  const top = resultados[0] ?? null;
  if (!top) return { confianca: "baixa", casou: false, principal: null, relacionados: [] };

  if (top.score >= LIMIAR_ALTA) {
    return { confianca: "alta", casou: true, principal: top, relacionados: resultados.slice(1, 3) };
  }
  if (top.score >= LIMIAR_MEDIA) {
    return { confianca: "media", casou: false, principal: top, relacionados: resultados.slice(1, 3) };
  }
  return { confianca: "baixa", casou: false, principal: null, relacionados: resultados.slice(0, 3) };
}
