/**
 * Testes de rota HTTP do módulo Formação Específica (cópia enxuta do vocacional,
 * SEM caminho canônico). Exercita os handlers reais — guard (flag próprio), papel,
 * escopo de tenant, cota por plano e inscrição (existente/avulso) — mockando só I/O.
 */
import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    organizacao: { findUnique: vi.fn() },
    grupoFormacao: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    formando: { findFirst: vi.fn(), create: vi.fn() },
    usuario: { findFirst: vi.fn() },
    inscricaoFormacaoEspecifica: { findFirst: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), delete: vi.fn() },
  },
}));
vi.mock("@/lib/audit-log", () => ({
  logAction: vi.fn(),
  logError: vi.fn(),
  getClientIp: vi.fn(() => "10.0.0.1"),
}));
vi.mock("@/lib/rate-limit", () => ({
  limiters: { mutation: vi.fn(async () => ({ allowed: true })) },
}));
vi.mock("@/lib/plan-limits", () => ({
  canAddFormacaoEspecifica: vi.fn(async () => ({ allowed: true })),
  canAddUser: vi.fn(async () => ({ allowed: true })),
  notifyAvancadoLimitIfNeeded: vi.fn(),
}));

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canAddFormacaoEspecifica } from "@/lib/plan-limits";

import { GET as estruturasGET, POST as estruturasPOST } from "@/app/api/formacao-especifica/estruturas/route";
import { GET as inscricoesGET, POST as inscricoesPOST } from "@/app/api/formacao-especifica/estruturas/[id]/inscricoes/route";

const mockAuth = vi.mocked(auth);
const ORG = "org_a";

type Role = "formador_comunitario" | "formador_geral" | "administrador";

function session(role: Role, opts: { id?: string; org?: string } = {}) {
  return { user: { id: opts.id ?? "user_1", role, organizacaoId: opts.org ?? ORG } } as never;
}

function jsonReq(body: unknown, method = "POST") {
  return new Request("http://test/api", { method, body: JSON.stringify(body), headers: { "content-type": "application/json" } });
}

const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  // Por padrão a org tem o módulo habilitado.
  vi.mocked(prisma.organizacao.findUnique).mockResolvedValue({ formacaoEspecificaHabilitado: true } as never);
});

describe("401 — sem sessão", () => {
  beforeEach(() => mockAuth.mockResolvedValue(null as never));
  it("GET /estruturas → 401", async () => {
    expect((await estruturasGET()).status).toBe(401);
  });
  it("POST /estruturas → 401", async () => {
    expect((await estruturasPOST(jsonReq({ nome: "X" }))).status).toBe(401);
  });
});

describe("403 — módulo não habilitado na org", () => {
  it("GET /estruturas com flag off → 403", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(prisma.organizacao.findUnique).mockResolvedValue({ formacaoEspecificaHabilitado: false } as never);
    expect((await estruturasGET()).status).toBe(403);
  });
});

describe("403 — papel insuficiente", () => {
  it("POST /estruturas com formador_comunitario → 403 (exige formador_geral)", async () => {
    mockAuth.mockResolvedValue(session("formador_comunitario"));
    expect((await estruturasPOST(jsonReq({ nome: "Curso" }))).status).toBe(403);
  });
});

describe("cota do plano", () => {
  it("POST /estruturas na cota → 403 com code QUOTA_REACHED", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(canAddFormacaoEspecifica).mockResolvedValue({ allowed: false, reason: "Limite atingido", current: 3, limit: 3 } as never);
    const res = await estruturasPOST(jsonReq({ nome: "Curso" }));
    expect(res.status).toBe(403);
    const j = await res.json();
    expect(j.code).toBe("QUOTA_REACHED");
  });

  it("POST /estruturas abaixo da cota → 201", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(canAddFormacaoEspecifica).mockResolvedValue({ allowed: true } as never);
    vi.mocked(prisma.grupoFormacao.create).mockResolvedValue({ id: "e1", nome: "Curso" } as never);
    const res = await estruturasPOST(jsonReq({ nome: "Curso", categoria: "curso" }));
    expect(res.status).toBe(201);
    const arg = vi.mocked(prisma.grupoFormacao.create).mock.calls[0][0] as { data: { tipo: string; organizacaoId: string } };
    expect(arg.data.tipo).toBe("especifica");
    expect(arg.data.organizacaoId).toBe(ORG);
  });
});

describe("inscrições — isolamento de tenant e modos", () => {
  it("POST /inscricoes em estrutura de outra org → 404", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(prisma.grupoFormacao.findFirst).mockResolvedValue(null as never);
    const res = await inscricoesPOST(jsonReq({ formandoId: "f1" }), ctx("e_alheia"));
    expect(res.status).toBe(404);
    const arg = vi.mocked(prisma.grupoFormacao.findFirst).mock.calls[0][0] as { where: { organizacaoId: string; tipo: string } };
    expect(arg.where.organizacaoId).toBe(ORG);
    expect(arg.where.tipo).toBe("especifica");
  });

  it("POST /inscricoes com formando existente → 201", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(prisma.grupoFormacao.findFirst).mockResolvedValue({ id: "e1" } as never);
    vi.mocked(prisma.formando.findFirst).mockResolvedValue({ id: "f1" } as never);
    vi.mocked(prisma.inscricaoFormacaoEspecifica.findUnique).mockResolvedValue(null as never);
    vi.mocked(prisma.inscricaoFormacaoEspecifica.create).mockResolvedValue({ id: "i1", formando: { id: "f1", nome: "Ana" } } as never);
    const res = await inscricoesPOST(jsonReq({ formandoId: "f1" }), ctx("e1"));
    expect(res.status).toBe(201);
  });

  it("POST /inscricoes avulso cria Formando mínimo → 201", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(prisma.grupoFormacao.findFirst).mockResolvedValue({ id: "e1" } as never);
    vi.mocked(prisma.formando.create).mockResolvedValue({ id: "f_novo" } as never);
    vi.mocked(prisma.inscricaoFormacaoEspecifica.findUnique).mockResolvedValue(null as never);
    vi.mocked(prisma.inscricaoFormacaoEspecifica.create).mockResolvedValue({ id: "i2", formando: { id: "f_novo", nome: "Novo" } } as never);
    const res = await inscricoesPOST(jsonReq({ novo: { nome: "Novo" } }), ctx("e1"));
    expect(res.status).toBe(201);
    expect(prisma.formando.create).toHaveBeenCalled();
  });

  it("GET /inscricoes escopa por organizacaoId", async () => {
    mockAuth.mockResolvedValue(session("administrador"));
    vi.mocked(prisma.grupoFormacao.findFirst).mockResolvedValue({ id: "e1" } as never);
    vi.mocked(prisma.inscricaoFormacaoEspecifica.findMany).mockResolvedValue([] as never);
    const res = await inscricoesGET(new Request("http://test/api"), ctx("e1"));
    expect(res.status).toBe(200);
    const arg = vi.mocked(prisma.inscricaoFormacaoEspecifica.findMany).mock.calls[0][0] as { where: { organizacaoId: string } };
    expect(arg.where.organizacaoId).toBe(ORG);
  });
});
