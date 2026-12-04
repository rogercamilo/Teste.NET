import { describe, it, expect } from "vitest";
import { buildBreadcrumbs, type Termos } from "@/components/layout/routes";
import { resolveNavGroups } from "@/components/layout/nav-items";

// Termos padrão (sem customização do tenant) e customizados.
const PADRAO: Termos = { grupoFormacao: "Grupo de Formação", formando: "Formando" };
const CUSTOM: Termos = { grupoFormacao: "Morada", formando: "Membro" };

const labels = (pathname: string, termos: Termos = PADRAO, tab?: string | null) =>
  buildBreadcrumbs(pathname, termos, tab).map((c) => `${c.label}@${c.href}`);

/**
 * Caracterização do breadcrumb derivado do registro único (`routes.ts`). Fixa a
 * saída para uma matriz de caminhos — a maioria idêntica ao comportamento
 * anterior; algumas rotas (relatorios, vocacional, livros, vitrine) que caíam no
 * fallback feio agora têm rótulo/hierarquia corretos (ganho intencional da fonte
 * única).
 */
describe("buildBreadcrumbs", () => {
  it("raiz e rotas simples", () => {
    expect(labels("/")).toEqual(["Dashboard@/dashboard"]);
    expect(labels("/dashboard")).toEqual(["Dashboard@/dashboard"]);
    expect(labels("/agenda")).toEqual(["Agenda@/agenda"]);
    expect(labels("/configuracoes")).toEqual(["Configurações@/configuracoes"]);
    expect(labels("/viewer")).toEqual(["Visualizador@/viewer"]);
    // Ganho: antes caía no fallback "Relatorios" (sem acento).
    expect(labels("/relatorios")).toEqual(["Relatórios@/relatorios"]);
  });

  it("seção Formativo + sub-ações", () => {
    expect(labels("/planos")).toEqual(["Formativo@/planos", "Planos Formativos@/planos"]);
    expect(labels("/planos/novo")).toEqual([
      "Formativo@/planos", "Planos Formativos@/planos", "Novo Plano@/planos/novo",
    ]);
    expect(labels("/planos/abc123")).toEqual([
      "Formativo@/planos", "Planos Formativos@/planos", "Detalhes@/planos/abc123",
    ]);
    expect(labels("/planos/abc123/editar")).toEqual([
      "Formativo@/planos", "Planos Formativos@/planos",
      "Detalhes@/planos/abc123", "Editar Plano@/planos/abc123/editar",
    ]);
    expect(labels("/grades/novo")).toEqual([
      "Formativo@/grades", "Grades Formativas@/grades", "Nova Grade@/grades/novo",
    ]);
    expect(labels("/formacoes")).toEqual(["Formativo@/formacoes", "Formações@/formacoes"]);
  });

  it("seção Gestão Comunitária + terminologia do tenant", () => {
    expect(labels("/formandos")).toEqual(["Gestão Comunitária@/formandos", "Formandos@/formandos"]);
    expect(labels("/formandos", CUSTOM)).toEqual(["Gestão Comunitária@/formandos", "Membros@/formandos"]);

    expect(labels("/grupos-formacao", CUSTOM)).toEqual([
      "Gestão Comunitária@/grupos-formacao", "Moradas@/grupos-formacao",
    ]);
    expect(labels("/grupos-formacao/nova", CUSTOM)).toEqual([
      "Gestão Comunitária@/grupos-formacao", "Moradas@/grupos-formacao", "Nova Morada@/grupos-formacao/nova",
    ]);

    // documentos aponta a migalha-pai para /grupos-formacao (override).
    expect(labels("/documentos")).toEqual([
      "Gestão Comunitária@/grupos-formacao", "Auditoria Documental@/documentos",
    ]);
    expect(labels("/jornada-vocacional/xyz")).toEqual([
      "Gestão Comunitária@/jornada-vocacional", "Jornada Vocacional@/jornada-vocacional",
      "Detalhes@/jornada-vocacional/xyz",
    ]);
    expect(labels("/comentarios")).toEqual(["Gestão Comunitária@/comentarios", "Comentários@/comentarios"]);
    // Ganho: antes caíam no fallback capitalizado feio ("Vocacional", "Livro-registro").
    expect(labels("/vocacional")).toEqual(["Gestão Comunitária@/vocacional", "Período Vocacional@/vocacional"]);
    expect(labels("/livro-registro")).toEqual([
      "Gestão Comunitária@/livro-registro", "Livro de Registro@/livro-registro",
    ]);
  });

  it("rota desconhecida cai no fallback capitalizado", () => {
    expect(labels("/rota-inexistente")).toEqual(["Rota-inexistente@/rota-inexistente"]);
  });

  it("cockpit super-admin (abas + sub-rotas)", () => {
    expect(labels("/super-admin")).toEqual(["Super Admin@/super-admin", "Visão Geral@/super-admin?tab=visao-geral"]);
    expect(labels("/super-admin", PADRAO, "financeiro")).toEqual([
      "Super Admin@/super-admin", "Financeiro@/super-admin?tab=financeiro",
    ]);
    expect(labels("/super-admin/organizacoes/org_1")).toEqual([
      "Super Admin@/super-admin", "Organizações@/super-admin?tab=organizacoes",
      "Detalhes@/super-admin/organizacoes/org_1",
    ]);
    expect(labels("/super-admin/organizacoes/org_1/reset-credenciais")).toEqual([
      "Super Admin@/super-admin", "Organizações@/super-admin?tab=organizacoes",
      "Reset de Credenciais@/super-admin/organizacoes/org_1/reset-credenciais",
    ]);
  });
});

/** Estrutura da navegação lateral derivada do mesmo registro. */
describe("resolveNavGroups", () => {
  const sectionLabels = (groups: { label: string }[]) => groups.map((g) => g.label);
  const hrefsOf = (groups: { label: string; items: { href: string }[] }[], section: string) =>
    groups.find((g) => g.label === section)?.items.map((i) => i.href) ?? [];

  it("gestão: ordem canônica das seções + todas as rotas (vocacional on)", () => {
    const groups = resolveNavGroups({
      role: "administrador", termoGrupoFormacao: "Grupo de Formação", termoFormando: "Formando",
      tipoOrg: "nova_comunidade", vocacionalOk: true,
    });
    expect(sectionLabels(groups)).toEqual(["Principal", "Formativo", "Gestão Comunitária", "Sistema"]);
    expect(hrefsOf(groups, "Principal")).toEqual(["/dashboard", "/agenda", "/relatorios"]);
    expect(hrefsOf(groups, "Formativo")).toEqual(["/planos", "/grades", "/formacoes"]);
    expect(hrefsOf(groups, "Gestão Comunitária")).toEqual([
      "/grupos-formacao", "/formandos", "/documentos", "/jornada-vocacional",
      "/vocacional", "/livro-registro", "/livro-promessas", "/vitrine",
    ]);
    expect(hrefsOf(groups, "Sistema")).toEqual(["/configuracoes"]);
  });

  it("gestão: guards removem vocacional (off) e jornada (tipoOrg não canônico)", () => {
    const groups = resolveNavGroups({
      role: "formador_geral", termoGrupoFormacao: "Morada", termoFormando: "Membro",
      tipoOrg: "grupo_oracao", vocacionalOk: false,
    });
    expect(hrefsOf(groups, "Gestão Comunitária")).toEqual(["/grupos-formacao", "/formandos", "/documentos"]);
    // terminologia aplicada nos rótulos:
    const gc = groups.find((g) => g.label === "Gestão Comunitária")!;
    expect(gc.items.map((i) => i.title)).toEqual(["Moradas", "Membros", "Auditoria Documental"]);
  });

  it("fundador usa a navegação de gestão completa", () => {
    const groups = resolveNavGroups({
      role: "fundador", termoGrupoFormacao: "Grupo de Formação", termoFormando: "Formando",
      tipoOrg: "nova_comunidade", vocacionalOk: true,
    });
    expect(sectionLabels(groups)).toEqual(["Principal", "Formativo", "Gestão Comunitária", "Sistema"]);
  });

  it("formador comunitário: injeta Visão Geral da morada no topo da Gestão", () => {
    const groups = resolveNavGroups({
      role: "formador_comunitario", grupoFormacaoId: "G1",
      termoGrupoFormacao: "Morada", termoFormando: "Membro",
      tipoOrg: "nova_comunidade", vocacionalOk: true,
    });
    expect(sectionLabels(groups)).toEqual(["Principal", "Formativo", "Gestão Comunitária", "Sistema"]);
    expect(hrefsOf(groups, "Gestão Comunitária")).toEqual(["/grupos-formacao/G1", "/formandos", "/jornada-vocacional"]);
  });

  it("formador pedagógico: sem Gestão Comunitária", () => {
    const groups = resolveNavGroups({
      role: "formador_pedagogico", termoGrupoFormacao: "Morada", termoFormando: "Membro",
      tipoOrg: "nova_comunidade", vocacionalOk: true,
    });
    expect(sectionLabels(groups)).toEqual(["Principal", "Formativo", "Sistema"]);
    expect(hrefsOf(groups, "Principal")).toEqual(["/dashboard", "/agenda"]);
  });

  it("super admin: navegação própria do cockpit", () => {
    const groups = resolveNavGroups({
      role: "super_admin", termoGrupoFormacao: "x", termoFormando: "y",
      tipoOrg: "nova_comunidade", vocacionalOk: true,
    });
    expect(sectionLabels(groups)).toEqual(["Principal", "Negócio", "Plataforma", "Sistema"]);
  });
});
