import { describe, it, expect } from "vitest";
import {
  normalizarPergunta,
  canonizarTermos,
  decidirResposta,
  LIMIAR_RESPOSTA,
  type ArtigoResultado,
} from "@/lib/assistente/ranking";
import type { AjudaTermos } from "@/lib/ajuda/conteudo";

const TERMOS: AjudaTermos = {
  grupoFormacao: "Célula",
  formando: "Membro",
  formacaoEspecifica: "Curso",
};

function artigo(slug: string, score: number): ArtigoResultado {
  return { slug, secao: "x", titulo: slug, corpo: "", deepLink: null, gatedModulo: null, score };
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
  it("responde quando o principal passa o limiar", () => {
    const d = decidirResposta([artigo("a", LIMIAR_RESPOSTA + 0.5), artigo("b", 0.2), artigo("c", 0.1)]);
    expect(d.casou).toBe(true);
    expect(d.principal?.slug).toBe("a");
    expect(d.relacionados.map((r) => r.slug)).toEqual(["b", "c"]);
  });
  it("cai no fallback quando abaixo do limiar (e oferece os melhores como sugestão)", () => {
    const d = decidirResposta([artigo("a", 0.1), artigo("b", 0.05)]);
    expect(d.casou).toBe(false);
    expect(d.principal).toBeNull();
    expect(d.relacionados.map((r) => r.slug)).toEqual(["a", "b"]);
  });
  it("fallback com lista vazia", () => {
    const d = decidirResposta([]);
    expect(d.casou).toBe(false);
    expect(d.principal).toBeNull();
    expect(d.relacionados).toEqual([]);
  });
});
