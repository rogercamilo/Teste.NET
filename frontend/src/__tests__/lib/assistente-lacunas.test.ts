import { describe, it, expect } from "vitest";
import { scrubPII, agregarLacunas, type LogEntrada } from "@/lib/assistente/lacunas";

describe("scrubPII", () => {
  it("remove e-mail, telefone, CPF e sequências longas de dígitos", () => {
    expect(scrubPII("fale com joao@teste.com")).toContain("«email»");
    expect(scrubPII("meu cpf 123.456.789-00")).toContain("«cpf»");
    expect(scrubPII("ligar (11) 98888-7777")).toContain("«telefone»");
    expect(scrubPII("codigo 123456")).toContain("«num»");
  });
});

describe("agregarLacunas", () => {
  const log = (
    organizacaoId: string,
    perguntaNormalizada: string,
    casou: boolean,
    avaliacao: number | null = null,
    artigoSlug: string | null = null,
  ): LogEntrada => ({ organizacaoId, perguntaNormalizada, artigoSlug, casou, avaliacao });

  it("k-anonimato: só expõe lacuna vista em ≥2 tenants", () => {
    const logs: LogEntrada[] = [
      // "exportar whatsapp" em 2 tenants → aparece
      log("org1", "como exportar para o whatsapp", false),
      log("org2", "como exportar para o whatsapp", false),
      // "coisa secreta de um tenant só" em 1 tenant → NÃO aparece
      log("org1", "coisa secreta do tenant", false),
    ];
    const r = agregarLacunas(logs, { kMin: 2 });
    const termos = r.lacunas.map((l) => l.termo);
    expect(termos).toContain("como exportar para o whatsapp");
    expect(termos).not.toContain("coisa secreta do tenant");
    expect(r.lacunas[0].tenants).toBe(2);
  });

  it("scrubbing de PII antes de agrupar (agrupa variações com PII diferente)", () => {
    const logs: LogEntrada[] = [
      log("org1", "o membro joao@a.com nao aparece", false),
      log("org2", "o membro maria@b.com nao aparece", false),
    ];
    const r = agregarLacunas(logs, { kMin: 2 });
    expect(r.lacunas).toHaveLength(1);
    expect(r.lacunas[0].termo).toContain("«email»");
    expect(r.lacunas[0].ocorrencias).toBe(2);
  });

  it("piores artigos por nº de 👎", () => {
    const logs: LogEntrada[] = [
      log("o1", "q", true, -1, "grupos"),
      log("o2", "q", true, -1, "grupos"),
      log("o3", "q", true, 1, "grupos"),
      log("o1", "q", true, -1, "agenda"),
    ];
    const r = agregarLacunas(logs);
    expect(r.piores[0].slug).toBe("grupos");
    expect(r.piores[0].negativos).toBe(2);
    expect(r.piores[0].total).toBe(3);
  });

  it("taxa sem resposta", () => {
    const logs: LogEntrada[] = [
      log("o1", "a", true),
      log("o1", "b", false),
      log("o2", "c", false),
      log("o2", "d", true),
    ];
    const r = agregarLacunas(logs);
    expect(r.totalPerguntas).toBe(4);
    expect(r.semResposta).toBe(2);
    expect(r.taxaSemResposta).toBe(0.5);
  });
});
