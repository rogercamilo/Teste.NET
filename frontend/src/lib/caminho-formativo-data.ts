/**
 * Loader (Prisma) do caminho formativo — SERVER-ONLY. O motor puro e os tipos
 * ficam em `caminho-formativo.ts` (seguro para o cliente). Este módulo importa
 * Prisma e NÃO deve ser importado por componentes cliente.
 */
import { prisma } from "@/lib/prisma";
import { hasVocacionalAccess } from "@/types";
import type { TipoOrganizacao } from "@/types";
import type { CaminhoPayload } from "@/lib/caminho-formativo";

export { construirGrafoCaminho } from "@/lib/caminho-formativo";
export type { GrafoCaminho } from "@/lib/caminho-formativo";

/** Carrega grades (da org + globais) e grupos com nível, escopados ao tenant. */
export async function carregarCaminhoFormativo(organizacaoId: string): Promise<CaminhoPayload> {
  const [grades, grupos, org] = await Promise.all([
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
    // Nomes das etapas configurados pelo tenant (Config → Comunidade) + flag do
    // módulo vocacional, para o caminho refletir a aba Comunidade.
    prisma.organizacao.findUnique({
      where: { id: organizacaoId },
      select: {
        tipoOrganizacao: true,
        vocacionalHabilitado: true,
        termoPreDiscipulado: true,
        termoDiscipulado: true,
        termoPrimeirasPromessas: true,
        termoFormacaoPermanente: true,
        termoVocacional: true,
      },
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
    etapaLabels: {
      "pre-discipulado": org?.termoPreDiscipulado?.trim() || "Pré-Discipulado",
      discipulado: org?.termoDiscipulado?.trim() || "Discipulado",
      "primeiras-promessas": org?.termoPrimeirasPromessas?.trim() || "Primeiras Promessas",
      "formacao-permanente": org?.termoFormacaoPermanente?.trim() || "Formação Permanente",
      vocacional: org?.termoVocacional?.trim() || "Período Vocacional",
    },
    // Orgs canônicas (nova_comunidade / instituto_religioso) têm o módulo
    // vocacional nativo; as demais dependem do flag. Usa o mesmo helper do
    // gate do dashboard/menu para a etapa vocacional não divergir entre eles.
    vocacionalHabilitado: hasVocacionalAccess(
      org?.tipoOrganizacao as TipoOrganizacao | null | undefined,
      org?.vocacionalHabilitado,
    ),
  };
}
