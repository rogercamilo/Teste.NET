import { vi, describe, it, expect, beforeAll, beforeEach } from "vitest";

const logAction = vi.fn();
vi.mock("@/lib/audit-log", () => ({
  logAction: (...args: unknown[]) => logAction(...args),
}));

// O módulo lê os thresholds de env no load. Setamos ANTES do import dinâmico
// (import estático seria içado acima destas atribuições — gotcha de ESM).
let registrarLeituraFicha: typeof import("@/lib/leitura-anomalia").registrarLeituraFicha;

beforeAll(async () => {
  process.env.LEITURA_ANOMALIA_WINDOW_MS = "60000";
  process.env.LEITURA_ANOMALIA_THRESHOLD = "5";
  ({ registrarLeituraFicha } = await import("@/lib/leitura-anomalia"));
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
});
