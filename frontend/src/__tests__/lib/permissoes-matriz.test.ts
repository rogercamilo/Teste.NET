import { describe, it, expect } from "vitest";
import {
  MATRIZ_PERMISSOES,
  PERFIS_COLUNAS,
  NIVEL_META,
  type PerfilColuna,
} from "@/lib/permissoes-matriz";
import { resolveNavGroups } from "@/components/layout/nav-items";

/**
 * Hrefs que cada perfil ENXERGA na navegação real, com todas as capacidades
 * ligadas e org canônica — assim o teste cobre também as rotas gated por
 * capability/tipoOrg. Fonte da verdade = `resolveNavGroups`.
 */
function hrefsVisiveis(role: PerfilColuna): Set<string> {
  const groups = resolveNavGroups({
    role,
    grupoFormacaoId: null,
    termoGrupoFormacao: "Morada",
    termoFormando: "Formando",
    termoFormacaoEspecifica: "Formação Específica",
    tipoOrg: "nova_comunidade",
    vocacionalOk: true,
    formacaoEspecificaOk: true,
  });
  return new Set(groups.flatMap((g) => g.items.map((i) => i.href)));
}

const TODAS_FEATURES = MATRIZ_PERMISSOES.flatMap((m) => m.features);

describe("matriz de permissões — consistência com a navegação real", () => {
  it("toda feature cobre os 5 perfis com um nível válido", () => {
    const validos = new Set(Object.keys(NIVEL_META));
    for (const f of TODAS_FEATURES) {
      for (const { key } of PERFIS_COLUNAS) {
        expect(f.niveis[key], `${f.nome} / ${key}`).toBeDefined();
        expect(validos.has(f.niveis[key]), `${f.nome} / ${key} = ${f.niveis[key]}`).toBe(true);
      }
    }
  });

  it("acesso na matriz (nível ≠ nenhum) casa com a visibilidade na navegação", () => {
    const visiveisPorPerfil = new Map<PerfilColuna, Set<string>>(
      PERFIS_COLUNAS.map(({ key }) => [key, hrefsVisiveis(key)]),
    );

    for (const f of TODAS_FEATURES) {
      if (!f.href) continue; // features transversais (abas internas, widget) não mapeiam a rota
      for (const { key } of PERFIS_COLUNAS) {
        const temAcessoMatriz = f.niveis[key] !== "nenhum";
        const veNaNav = visiveisPorPerfil.get(key)!.has(f.href);
        expect(
          temAcessoMatriz,
          `Divergência em "${f.nome}" (${f.href}) para ${key}: matriz=${f.niveis[key]} nav=${veNaNav ? "vê" : "não vê"}`,
        ).toBe(veNaNav);
      }
    }
  });

  it("nenhum href da matriz é desconhecido pela navegação (pega rota renomeada)", () => {
    // União de tudo que QUALQUER perfil vê — se um href da matriz não aparece em
    // nenhum, provavelmente a rota foi renomeada/removida.
    const todosVisiveis = new Set(
      PERFIS_COLUNAS.flatMap(({ key }) => [...hrefsVisiveis(key)]),
    );
    for (const f of TODAS_FEATURES) {
      if (!f.href) continue;
      expect(todosVisiveis.has(f.href), `href órfão na matriz: ${f.href} (${f.nome})`).toBe(true);
    }
  });
});
