/**
 * Agregação do APRENDIZADO do assistente — núcleo PURO (sem Prisma/React).
 *
 * Transforma os logs de perguntas (plano do TENANT) em métricas do plano GLOBAL,
 * respeitando o isolamento entre tenants:
 *  - NUNCA recebe a pergunta CRUA (o chamador seleciona só `perguntaNormalizada`);
 *  - aplica SCRUBBING de PII no texto antes de qualquer exibição;
 *  - só expõe um termo/pergunta sem-resposta quando ele aparece em ≥ k tenants
 *    distintos (k-ANONIMATO) — padrões de um único tenant não são identificáveis.
 *
 * O resultado alimenta o painel do super-admin, que decide manualmente o que
 * vira artigo novo do KB (curadoria humana no portão). Nenhum dado de tenant
 * cruza para o KB — só conteúdo revisado.
 */

export interface LogEntrada {
  organizacaoId: string;
  perguntaNormalizada: string;
  artigoSlug: string | null;
  casou: boolean;
  avaliacao: number | null; // 1 👍 | -1 👎 | null
}

export interface ArtigoMetrica {
  slug: string;
  total: number;
  positivos: number;
  negativos: number;
  taxaNegativa: number;
}

export interface LacunaAgregada {
  termo: string; // pergunta normalizada + com PII removida
  ocorrencias: number;
  tenants: number; // nº de tenants distintos (≥ kMin)
}

export interface ResumoLacunas {
  totalPerguntas: number;
  semResposta: number;
  taxaSemResposta: number;
  piores: ArtigoMetrica[];
  lacunas: LacunaAgregada[];
}

/** Remove PII comum do texto antes de exibir globalmente. */
export function scrubPII(texto: string): string {
  return texto
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/gi, "«email»") // e-mails
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "«cpf»") // CPF
    .replace(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/g, "«telefone»") // telefone BR
    .replace(/\b\d{4,}\b/g, "«num»") // sequências longas de dígitos
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Agrega os logs em métricas globais seguras. `kMin` = mínimo de tenants
 * distintos para uma lacuna aparecer (k-anonimato; padrão 2).
 */
export function agregarLacunas(logs: LogEntrada[], opts: { kMin?: number; limite?: number } = {}): ResumoLacunas {
  const kMin = opts.kMin ?? 2;
  const limite = opts.limite ?? 20;

  const totalPerguntas = logs.length;
  const semResposta = logs.filter((l) => !l.casou).length;

  // Desempenho por artigo (só agregados — sem texto cru).
  const porArtigo = new Map<string, { total: number; pos: number; neg: number }>();
  for (const l of logs) {
    if (!l.casou || !l.artigoSlug) continue;
    const a = porArtigo.get(l.artigoSlug) ?? { total: 0, pos: 0, neg: 0 };
    a.total++;
    if (l.avaliacao === 1) a.pos++;
    else if (l.avaliacao === -1) a.neg++;
    porArtigo.set(l.artigoSlug, a);
  }
  const piores: ArtigoMetrica[] = [...porArtigo.entries()]
    .map(([slug, a]) => ({
      slug,
      total: a.total,
      positivos: a.pos,
      negativos: a.neg,
      taxaNegativa: a.total ? a.neg / a.total : 0,
    }))
    .sort((x, y) => y.negativos - x.negativos || y.taxaNegativa - x.taxaNegativa)
    .slice(0, limite);

  // Lacunas: perguntas sem resposta, agrupadas por texto scrubbed, com k-anonimato.
  const grupos = new Map<string, { ocorrencias: number; tenants: Set<string> }>();
  for (const l of logs) {
    if (l.casou) continue;
    const termo = scrubPII(l.perguntaNormalizada);
    if (!termo) continue;
    const g = grupos.get(termo) ?? { ocorrencias: 0, tenants: new Set<string>() };
    g.ocorrencias++;
    g.tenants.add(l.organizacaoId);
    grupos.set(termo, g);
  }
  const lacunas: LacunaAgregada[] = [...grupos.entries()]
    .filter(([, g]) => g.tenants.size >= kMin) // k-anonimato: ≥ kMin tenants
    .map(([termo, g]) => ({ termo, ocorrencias: g.ocorrencias, tenants: g.tenants.size }))
    .sort((a, b) => b.ocorrencias - a.ocorrencias)
    .slice(0, limite);

  return {
    totalPerguntas,
    semResposta,
    taxaSemResposta: totalPerguntas ? semResposta / totalPerguntas : 0,
    piores,
    lacunas,
  };
}
