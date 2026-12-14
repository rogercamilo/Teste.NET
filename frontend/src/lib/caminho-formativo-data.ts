/**
 * Loader (Prisma) do caminho formativo — SERVER-ONLY. O motor puro e os tipos
 * ficam em `caminho-formativo.ts` (seguro para o cliente). Este módulo importa
 * Prisma e NÃO deve ser importado por componentes cliente.
 */
import { prisma } from "@/lib/prisma";
import type { CaminhoPayload } from "@/lib/caminho-formativo";

export { construirGrafoCaminho } from "@/lib/caminho-formativo";
export type { GrafoCaminho } from "@/lib/caminho-formativo";

/** Carrega grades (da org + globais) e grupos com nível, escopados ao tenant. */
export async function carregarCaminhoFormativo(organizacaoId: string): Promise<CaminhoPayload> {
  const [grades, grupos] = await Promise.all([
    prisma.gradeFormativa.findMany({
      where: { OR: [{ organizacaoId }, { isGlobal: true }] },
      select: { id: true, nome: true, nivelFormativo: true, ativo: true, planoNome: true },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    }),
    prisma.grupoFormacao.findMany({
      where: { organizacaoId, nivelFormativo: { not: null } },
      select: { id: true, nome: true, nivelFormativo: true, gradeId: true },
      orderBy: { nome: "asc" },
    }),
  ]);
  return {
    grades: grades.map((g) => ({
      id: g.id,
      nome: g.nome?.trim() || "Grade sem nome",
      nivel: g.nivelFormativo,
      ativo: g.ativo,
      planoNome: g.planoNome,
    })),
    grupos: grupos.map((g) => ({
      id: g.id,
      nome: g.nome,
      nivel: g.nivelFormativo,
      gradeId: g.gradeId,
    })),
  };
}
