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
  score: number;
}

/** Score combinado mínimo (FTS*5 + word_similarity) para considerar que "casou".
 * Calibrado contra o KB semeado: matches reais pontuam ≥0.35 (o mais fraco
 * legítimo, "trocar senha", ~0.35); perguntas sem relação não retornam nada. */
export const LIMIAR_RESPOSTA = 0.3;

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

export interface DecisaoResposta {
  casou: boolean;
  principal: ArtigoResultado | null;
  relacionados: ArtigoResultado[];
}

/** Decide, a partir dos resultados ordenados, se responde ou cai no fallback. */
export function decidirResposta(resultados: ArtigoResultado[]): DecisaoResposta {
  const principal = resultados[0] ?? null;
  const casou = !!principal && principal.score >= LIMIAR_RESPOSTA;
  return {
    casou,
    principal: casou ? principal : null,
    // No fallback, oferecemos os melhores como sugestões (mesmo abaixo do limiar).
    relacionados: casou ? resultados.slice(1, 3) : resultados.slice(0, 3),
  };
}
