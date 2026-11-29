import { vi, describe, it, expect, beforeAll, beforeEach } from "vitest";

const logAction = vi.fn();
vi.mock("@/lib/audit-log", () => ({
  logAction: (...args: unknown[]) => logAction(...args),
}));

// O módulo lê os thresholds de env no load. Setamos ANTES do import dinâmico
// (import estático seria içado acima destas atribuições — gotcha de ESM).
let registrarLeituraFicha: typeof import("@/lib/leitura-anomalia").registrarLeituraFicha;
let registrarLeituraRecurso: typeof import("@/lib/leitura-anomalia").registrarLeituraRecurso;

beforeAll(async () => {
  process.env.LEITURA_ANOMALIA_WINDOW_MS = "60000";
  process.env.LEITURA_ANOMALIA_THRESHOLD = "5";
  ({ registrarLeituraFicha, registrarLeituraRecurso } = await import("@/lib/leitura-anomalia"));
});

function lerFichas(userId: string, ids: string[]) {
  for (const fichaId of ids) {
    registrarLeituraFicha({ userId, organizacaoId: "org1", fichaId, ip: "1.2.3.4" });
  }
}

describe("registrarLeituraFicha (detecção de anomalia de leitura)", () => {
  beforeEach(() => {
    logAction.mockClear();
  });

  it("não alerta abaixo do limiar de fichas distintas", () => {
    lerFichas("u-baixo", ["a", "b", "c", "d"]); // 4 < 5
    expect(logAction).not.toHaveBeenCalled();
  });

  it("alerta ao cruzar o limiar de fichas DISTINTAS", () => {
    lerFichas("u-scraper", ["a", "b", "c", "d", "e"]); // 5 >= 5
    expect(logAction).toHaveBeenCalledTimes(1);
    const [acao, userId, ip, detalhes, orgId] = logAction.mock.calls[0];
    expect(acao).toBe("leitura_massa_detectada");
    expect(userId).toBe("u-scraper");
    expect(ip).toBe("1.2.3.4");
    expect(orgId).toBe("org1");
    expect(detalhes).toMatchObject({ recurso: "ficha_formando", distintos: 5 });
  });

  it("ignora repetição da MESMA ficha (conta só distintas)", () => {
    lerFichas("u-repete", ["a", "a", "a", "a", "a", "a"]); // 1 distinta
    expect(logAction).not.toHaveBeenCalled();
  });

  it("não dispara sem userId (fire-and-forget seguro)", () => {
    for (let i = 0; i < 10; i++) {
      registrarLeituraFicha({ fichaId: `f${i}`, organizacaoId: "org1" });
    }
    expect(logAction).not.toHaveBeenCalled();
  });

  it("respeita o cooldown: não re-alerta na mesma rajada contínua", () => {
    const ids = Array.from({ length: 20 }, (_, i) => `x${i}`);
    lerFichas("u-cooldown", ids); // cruza o limiar uma vez; zera e segue contando
    // Só um alerta mesmo com 20 fichas (o cooldown bloqueia o segundo).
    expect(logAction).toHaveBeenCalledTimes(1);
  });

  it("tipos distintos têm buckets independentes (não somam entre si)", () => {
    // 4 fichas + 4 dossiês para o mesmo usuário: nenhum tipo cruza o limiar de 5.
    for (const id of ["a", "b", "c", "d"]) {
      registrarLeituraRecurso({ userId: "u-mix", tipo: "ficha_formando", recursoId: id });
      registrarLeituraRecurso({ userId: "u-mix", tipo: "dossie_formando", recursoId: id });
    }
    expect(logAction).not.toHaveBeenCalled();
  });

  it("alerta rotula o recurso com o tipo informado", () => {
    const ids = Array.from({ length: 5 }, (_, i) => `d${i}`);
    for (const recursoId of ids) {
      registrarLeituraRecurso({ userId: "u-dossie", organizacaoId: "org1", tipo: "dossie_formando", recursoId });
    }
    expect(logAction).toHaveBeenCalledTimes(1);
    const [, , , detalhes] = logAction.mock.calls[0];
    expect(detalhes).toMatchObject({ recurso: "dossie_formando", distintos: 5 });
  });
});
