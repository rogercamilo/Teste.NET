/**
 * Matriz CURADA de permissões — fonte única e DOCUMENTAL (não é fonte de
 * autorização; o app continua decidindo acesso em `proxy`, `nav-items` e nos
 * helpers de `types/index.ts`). Esta matriz apenas DESCREVE, para exibição
 * transparente em Configurações → Permissões, qual o nível de cada perfil em cada
 * feature, agrupada por módulo.
 *
 * Mantê-la em sincronia com o código real é garantido por
 * `src/__tests__/lib/permissoes-matriz.test.ts`, que confere o binário
 * acesso⟺navegação (via `resolveNavGroups`) para toda feature com `href`. Os
 * níveis finos (ver/operar/gerir) são curados — ao mudar uma regra de permissão,
 * ajuste aqui também.
 *
 * Papéis de tenant apenas — `super_admin` é nível-plataforma (opera só pelo
 * cockpit) e não entra como coluna.
 */

export type NivelAcesso = "gerir" | "operar" | "ver" | "nenhum";

export type PerfilColuna =
  | "administrador"
  | "fundador"
  | "formador_geral"
  | "formador_comunitario"
  | "formador_pedagogico";

/** Colunas da matriz, NA ORDEM de exibição. `curto` é usado no cabeçalho estreito. */
export const PERFIS_COLUNAS: { key: PerfilColuna; label: string; curto: string }[] = [
  { key: "administrador", label: "Administrador", curto: "Admin" },
  { key: "fundador", label: "Fundador", curto: "Fundador" },
  { key: "formador_geral", label: "Formador Geral", curto: "F. Geral" },
  { key: "formador_comunitario", label: "Formador Comunitário", curto: "F. Comunitário" },
  { key: "formador_pedagogico", label: "Formador Pedagógico", curto: "F. Pedagógico" },
];

/** Chave de terminologia do tenant para resolver o rótulo da feature (ver `useTermos`). */
export type TermoFeature = "grupoFormacao" | "formando" | "formacaoEspecifica";

export interface FeaturePermissao {
  /** Rótulo base; se `termo`, a UI substitui pelo termo do tenant. */
  nome: string;
  termo?: TermoFeature;
  /** Rota canônica (quando a feature mapeia 1:1 a uma rota) — usada pelo teste de consistência. */
  href?: string;
  /** Observação curta (ex.: dependência de módulo, restrição de perfil). */
  nota?: string;
  niveis: Record<PerfilColuna, NivelAcesso>;
}

export interface ModuloPermissao {
  modulo: string;
  descricao?: string;
  features: FeaturePermissao[];
}

// Atalhos para montar as linhas de forma legível.
const N = (
  administrador: NivelAcesso,
  fundador: NivelAcesso,
  formador_geral: NivelAcesso,
  formador_comunitario: NivelAcesso,
  formador_pedagogico: NivelAcesso,
): Record<PerfilColuna, NivelAcesso> => ({
  administrador,
  fundador,
  formador_geral,
  formador_comunitario,
  formador_pedagogico,
});

/**
 * A matriz. Ordem dos módulos = ordem canônica das seções do sidebar
 * (Principal → Gestão Comunitária → Formativo → Sistema).
 */
export const MATRIZ_PERMISSOES: ModuloPermissao[] = [
  {
    modulo: "Principal",
    descricao: "Visão geral do dia a dia, acessível a todos os perfis.",
    features: [
      { nome: "Dashboard", href: "/dashboard", niveis: N("ver", "ver", "ver", "ver", "ver") },
      { nome: "Agenda", href: "/agenda", niveis: N("gerir", "gerir", "gerir", "operar", "operar") },
      {
        nome: "Relatórios", href: "/relatorios",
        nota: "Formador Pedagógico não acessa áreas de acompanhamento.",
        niveis: N("operar", "operar", "operar", "operar", "nenhum"),
      },
    ],
  },
  {
    modulo: "Gestão Comunitária",
    descricao: "Acompanhamento das pessoas e das estruturas da comunidade.",
    features: [
      {
        nome: "Moradas", termo: "grupoFormacao", href: "/grupos-formacao",
        nota: "O Formador Comunitário acessa a sua própria pelo painel inicial.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
      { nome: "Formandos", termo: "formando", href: "/formandos", niveis: N("gerir", "gerir", "gerir", "operar", "nenhum") },
      { nome: "Auditoria Documental", href: "/documentos", niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum") },
      {
        nome: "Jornada Vocacional", href: "/jornada-vocacional",
        nota: "Comunidades e Institutos.",
        niveis: N("gerir", "gerir", "gerir", "ver", "nenhum"),
      },
      {
        nome: "Módulo Vocacional", href: "/vocacional",
        nota: "Requer o Módulo Vocacional ativo.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
      {
        nome: "Formação Específica", termo: "formacaoEspecifica", href: "/formacao-especifica",
        nota: "Requer o módulo ativo; cota por plano.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
      {
        nome: "Livro de Registro", href: "/livro-registro",
        nota: "Requer o Módulo Vocacional ativo.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
      {
        nome: "Livro de Promessas", href: "/livro-promessas",
        nota: "Requer o Módulo Vocacional ativo.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
      {
        nome: "Documentos Eclesiásticos", href: "/vitrine",
        nota: "Requer o Módulo Vocacional ativo.",
        niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum"),
      },
    ],
  },
  {
    modulo: "Formativo",
    descricao: "Elaboração do conteúdo e da trilha formativa.",
    features: [
      {
        nome: "Planos Formativos", href: "/planos",
        nota: "O Formador Pedagógico é autor de conteúdo.",
        niveis: N("gerir", "gerir", "gerir", "ver", "gerir"),
      },
      { nome: "Grades Formativas", href: "/grades", niveis: N("gerir", "gerir", "gerir", "ver", "gerir") },
      { nome: "Formações", href: "/formacoes", niveis: N("gerir", "gerir", "gerir", "operar", "gerir") },
    ],
  },
  {
    modulo: "Sistema",
    descricao: "Conta, preferências e administração da plataforma.",
    features: [
      { nome: "Perfil e Segurança", niveis: N("gerir", "gerir", "gerir", "gerir", "gerir"), nota: "Cada um gere a própria conta." },
      { nome: "Notificações", niveis: N("operar", "operar", "operar", "operar", "operar"), nota: "Preferências próprias." },
      { nome: "Mira IA (assistente)", niveis: N("operar", "operar", "operar", "operar", "operar"), nota: "Disponível a todos." },
      { nome: "Configurações gerais", href: "/configuracoes", niveis: N("gerir", "operar", "operar", "ver", "ver") },
      { nome: "Usuários", nota: "Aba de Configurações (gestão).", niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum") },
      { nome: "Dados da Comunidade", nota: "Aba de Configurações (gestão).", niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum") },
      { nome: "E-mail e Privacidade", nota: "Abas de Configurações (gestão).", niveis: N("gerir", "gerir", "gerir", "nenhum", "nenhum") },
      { nome: "Plano e Faturamento", nota: "Somente Administrador.", niveis: N("gerir", "nenhum", "nenhum", "nenhum", "nenhum") },
    ],
  },
];

/**
 * Metadados de apresentação por nível. COR NUNCA SOZINHA: cada chip leva
 * palavra (label) + ícone (resolvido no componente) + cor (badge). `ordem`
 * serve para a legenda.
 */
export const NIVEL_META: Record<
  NivelAcesso,
  { label: string; descricao: string; badge: string; ordem: number }
> = {
  gerir: {
    label: "Gerir",
    descricao: "Criar, editar, excluir e configurar",
    badge: "bg-primary/10 text-primary border-primary/25",
    ordem: 0,
  },
  operar: {
    label: "Operar",
    descricao: "Usar e registrar no próprio escopo",
    badge: "bg-info/10 text-info border-info/30",
    ordem: 1,
  },
  ver: {
    label: "Ver",
    descricao: "Somente leitura",
    badge: "bg-muted text-muted-foreground border-border",
    ordem: 2,
  },
  nenhum: {
    label: "Sem acesso",
    descricao: "Não disponível para o perfil",
    badge: "bg-transparent text-muted-foreground/50 border-transparent",
    ordem: 3,
  },
};

export const NIVEIS_ORDENADOS: NivelAcesso[] = (
  Object.keys(NIVEL_META) as NivelAcesso[]
).sort((a, b) => NIVEL_META[a].ordem - NIVEL_META[b].ordem);
