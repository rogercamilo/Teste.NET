import { describe, it, expect } from "vitest";
import {
  normalizarPergunta,
  canonizarTermos,
  decidirResposta,
  type ArtigoResultado,
} from "@/lib/assistente/ranking";
import type { AjudaTermos } from "@/lib/ajuda/conteudo";

const TERMOS: AjudaTermos = {
  grupoFormacao: "Célula",
  formando: "Membro",
  formacaoEspecifica: "Curso",
};

function artigo(slug: string, rankFts: number, sim: number): ArtigoResultado {
  return { slug, secao: "x", titulo: slug, corpo: "", deepLink: null, gatedModulo: null, rankFts, sim, score: rankFts * 5 + sim };
}

describe("normalizarPergunta", () => {
  it("minúsculas e colapsa espaços", () => {
    expect(normalizarPergunta("  Como   CRIO   uma Morada? ")).toBe("como crio uma morada?");
  });
});

describe("canonizarTermos", () => {
  it("troca o termo do tenant pelo padrão do KB (singular e plural)", () => {
    expect(canonizarTermos("como crio uma célula", TERMOS).toLowerCase()).toContain("morada");
    expect(canonizarTermos("ver minhas células", TERMOS).toLowerCase()).toContain("moradas");
    expect(canonizarTermos("acompanhar um membro", TERMOS).toLowerCase()).toContain("formando");
  });
  it("não mexe quando o tenant usa os termos padrão", () => {
    const padrao: AjudaTermos = { grupoFormacao: "Morada", formando: "Formando", formacaoEspecifica: "Formação Específica" };
    expect(canonizarTermos("como crio uma morada", padrao)).toBe("como crio uma morada");
  });
});

describe("decidirResposta", () => {
  it("ALTA: FTS casou e score alto → responde direto", () => {
    const d = decidirResposta([artigo("a", 0.1, 0.3), artigo("b", 0, 0.2), artigo("c", 0, 0.1)]);
    expect(d.confianca).toBe("alta");
    expect(d.casou).toBe(true);
    expect(d.principal?.slug).toBe("a");
    expect(d.relacionados.map((r) => r.slug)).toEqual(["b", "c"]);
  });
  it("MÉDIA: score plausível mas SEM casamento de FTS → confirma (não afirma)", () => {
    const d = decidirResposta([artigo("a", 0, 0.25), artigo("b", 0, 0.1)]);
    expect(d.confianca).toBe("media");
    expect(d.casou).toBe(false);
    expect(d.principal?.slug).toBe("a");
  });
  it("MÉDIA: FTS casou mas score fraco (abaixo do alto) → confirma", () => {
    const d = decidirResposta([artigo("a", 0.03, 0.03)]); // score 0.18
    expect(d.confianca).toBe("media");
  });
  it("BAIXA: sem sinal suficiente → fallback com sugestões", () => {
    const d = decidirResposta([artigo("a", 0, 0.1), artigo("b", 0, 0.05)]);
    expect(d.confianca).toBe("baixa");
    expect(d.casou).toBe(false);
    expect(d.principal).toBeNull();
    expect(d.relacionados.map((r) => r.slug)).toEqual(["a", "b"]);
  });
  it("lista vazia → baixa", () => {
    const d = decidirResposta([]);
    expect(d.confianca).toBe("baixa");
    expect(d.principal).toBeNull();
    expect(d.relacionados).toEqual([]);
  });
});
