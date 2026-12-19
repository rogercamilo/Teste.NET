/**
 * Loader de busca do assistente (SERVER-ONLY — importa Prisma). Recupera artigos
 * do KB por FTS português (sem acento) + trigram (tolerância a erro de digitação).
 * O núcleo puro (limiar, canonização de termos) vive em `ranking.ts`.
 */
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import type { ArtigoResultado } from "@/lib/assistente/ranking";

interface LinhaBusca {
  slug: string;
  secao: string;
  titulo: string;
  corpo: string;
  deepLink: string | null;
  gatedModulo: string | null;
  tipo: string;
  intentId: string | null;
  rank_fts: number;
  sim: number;
}

/**
 * Busca os artigos mais relevantes para `consulta` (já canonizada p/ os termos
 * padrão). Gating é filtrado em JS (KB é pequeno): artigos sem `gatedModulo` ou
 * cujo módulo está ativo no tenant.
 */
export async function buscarArtigos(
  consulta: string,
  opts: { modulosAtivos?: string[]; limite?: number } = {},
): Promise<ArtigoResultado[]> {
  const q = consulta.trim();
  if (!q) return [];
  const limite = opts.limite ?? 5;
  const modulosAtivos = opts.modulosAtivos ?? [];

  const linhas = await prisma.$queryRaw<LinhaBusca[]>(Prisma.sql`
    SELECT
      slug, secao, titulo, corpo, "deepLink", "gatedModulo", tipo, "intentId",
      ts_rank(to_tsvector('portuguese', f_unaccent(busca)), plainto_tsquery('portuguese', f_unaccent(${q}))) AS rank_fts,
      word_similarity(f_unaccent(${q}), f_unaccent(busca)) AS sim
    FROM "AssistenteArtigo"
    WHERE ativo = true
      AND (
        to_tsvector('portuguese', f_unaccent(busca)) @@ plainto_tsquery('portuguese', f_unaccent(${q}))
        OR word_similarity(f_unaccent(${q}), f_unaccent(busca)) > 0.25
      )
    ORDER BY
      (ts_rank(to_tsvector('portuguese', f_unaccent(busca)), plainto_tsquery('portuguese', f_unaccent(${q}))) * 5
        + word_similarity(f_unaccent(${q}), f_unaccent(busca))) DESC
    LIMIT 20
  `);

  return linhas
    .filter((l) => !l.gatedModulo || modulosAtivos.includes(l.gatedModulo))
    .map((l) => {
      const rankFts = Number(l.rank_fts);
      const sim = Number(l.sim);
      return {
        slug: l.slug,
        secao: l.secao,
        titulo: l.titulo,
        corpo: l.corpo,
        deepLink: l.deepLink,
        gatedModulo: l.gatedModulo,
        tipo: l.tipo,
        intentId: l.intentId,
        rankFts,
        sim,
        score: rankFts * 5 + sim,
      };
    })
    .slice(0, limite);
}
