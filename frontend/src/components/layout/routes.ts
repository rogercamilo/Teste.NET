import {
  BookHeart,
  BookMarked,
  BookOpen,
  Calendar,
  FileBarChart,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  LayoutDashboard,
  Library,
  MessageSquare,
  ScrollText,
  Settings,
  Sprout,
  Stamp,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { TipoOrganizacao } from "@/types";

/**
 * Registro canônico de rotas de tenant — FONTE ÚNICA de metadados de rota
 * (rótulo, ícone, seção, terminologia, hierarquia de breadcrumb). Tanto a
 * navegação lateral (`nav-items.resolveNavGroups` → sidebar + Cmd-K) quanto o
 * breadcrumb (`buildBreadcrumbs` → AppTopbar) DERIVAM daqui, de modo que o rótulo
 * ou a seção de uma rota vive em UM lugar só. Antes, label/seção eram duplicados
 * em `nav-items.ts` e no `buildBreadcrumbs`, e divergiam (ex.: a aba /relatorios
 * caía no fallback "Relatorios" sem acento).
 *
 * O super-admin NÃO entra aqui: o cockpit é uma página única com abas `?tab=`
 * (não rotas), e o breadcrumb o trata em caminho próprio.
 */

export type SectionLabel =
  | "Principal"
  | "Formativo"
  | "Gestão Comunitária"
  | "Sistema"
  // super-admin (nunca coexiste com as de tenant no mesmo menu):
  | "Negócio"
  | "Plataforma"
  | "Administração";

/**
 * Ordem canônica das seções do sidebar — IGUAL para todos os perfis:
 * Principal → Formativo → Gestão Comunitária → Sistema. Rótulos desconhecidos
 * caem logo antes de "Sistema". Imposto por `sectionRank` tanto na nav quanto na
 * ordenação, de modo que a ordem é garantida estruturalmente.
 */
export const SECTION_RANK: Record<string, number> = {
  Principal: 0,
  Formativo: 1,
  Negócio: 1, // super-admin (nunca coexiste com Formativo)
  "Gestão Comunitária": 2,
  Plataforma: 2, // super-admin (nunca coexiste com Gestão Comunitária)
  Administração: 3,
  Sistema: 5,
};
export const sectionRank = (label: string): number => SECTION_RANK[label] ?? 4;

/** Termos customizáveis por tenant que substituem rótulos base. */
export interface Termos {
  grupoFormacao: string;
  formando: string;
  /** Nome do módulo Formação Específica (usado VERBATIM, sem pluralizar). */
  formacaoEspecifica?: string;
}
export type TermoKey = "grupoFormacao" | "formando";

/**
 * Como a rota aparece no breadcrumb:
 * - `simple`  → uma migalha só (ex.: Dashboard, Agenda, Configurações).
 * - `section` → duas migalhas: a seção-pai (link) + a página (ex.: Formativo ›
 *   Planos Formativos).
 */
export type BreadcrumbKind = "simple" | "section";

export interface RouteMeta {
  href: string;
  /** Rótulo base; quando há `termo`, vira `${termos[termo]}s` (ex.: Moradas). */
  label: string;
  termo?: TermoKey;
  /** Termo usado VERBATIM como rótulo (sem pluralizar); ex.: nome do módulo Formação Específica. */
  termoVerbatim?: "formacaoEspecifica";
  icon: LucideIcon;
  section: SectionLabel;
  /** Restringe o item a um ou mais tipos de organização. Omitir = todos. */
  requiredTipoOrg?: TipoOrganizacao[];
  /**
   * "vocacional" = orgs canônicas OU com `vocacionalHabilitado`.
   * "formacaoEspecifica" = qualquer org com `formacaoEspecificaHabilitado`.
   */
  requiredCapability?: "vocacional" | "formacaoEspecifica";
  /** `false` = rota só de breadcrumb, fora do menu lateral (ex.: /viewer). */
  nav?: boolean;
  breadcrumb: BreadcrumbKind;
  /** Href da migalha-pai (seção). Default = o próprio `href`. */
  breadcrumbParentHref?: string;
  /** Rótulos de sub-ações (novo/nova/editar), resolvidos com os termos do tenant. */
  actions?: (termos: Termos) => Record<string, string>;
}

/**
 * Lista canônica, NA ORDEM de exibição dentro de cada seção. A navegação agrupa
 * por `section` preservando esta ordem; não dependa da posição relativa entre
 * seções (isso é resolvido por `sectionRank`).
 */
export const ROUTE_LIST: RouteMeta[] = [
  // ── Principal ──────────────────────────────────────────────────────────────
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, section: "Principal", breadcrumb: "simple" },
  { href: "/agenda", label: "Agenda", icon: Calendar, section: "Principal", breadcrumb: "simple" },
  { href: "/relatorios", label: "Relatórios", icon: FileBarChart, section: "Principal", breadcrumb: "simple" },

  // ── Gestão Comunitária ──────────────────────────────────────────────────────
  {
    href: "/grupos-formacao", label: "Moradas", termo: "grupoFormacao", icon: Home,
    section: "Gestão Comunitária", breadcrumb: "section",
    actions: (t) => ({ nova: `Nova ${t.grupoFormacao}` }),
  },
  { href: "/formandos", label: "Formandos", termo: "formando", icon: Users, section: "Gestão Comunitária", breadcrumb: "section" },
  {
    href: "/documentos", label: "Auditoria Documental", icon: FolderOpen,
    section: "Gestão Comunitária", breadcrumb: "section", breadcrumbParentHref: "/grupos-formacao",
  },
  {
    href: "/jornada-vocacional", label: "Jornada Vocacional", icon: ScrollText,
    section: "Gestão Comunitária", breadcrumb: "section",
    requiredTipoOrg: ["nova_comunidade", "instituto_religioso"],
  },
  { href: "/vocacional", label: "Módulo Vocacional", icon: Sprout, section: "Gestão Comunitária", breadcrumb: "section", requiredCapability: "vocacional" },
  { href: "/formacao-especifica", label: "Formação Específica", termoVerbatim: "formacaoEspecifica", icon: GraduationCap, section: "Gestão Comunitária", breadcrumb: "section", requiredCapability: "formacaoEspecifica" },
  { href: "/livro-registro", label: "Livro de Registro", icon: BookMarked, section: "Gestão Comunitária", breadcrumb: "section", requiredCapability: "vocacional" },
  { href: "/livro-promessas", label: "Livro de Promessas", icon: BookHeart, section: "Gestão Comunitária", breadcrumb: "section", requiredCapability: "vocacional" },
  { href: "/vitrine", label: "Documentos Eclesiásticos", icon: Stamp, section: "Gestão Comunitária", breadcrumb: "section", requiredCapability: "vocacional" },

  // ── Formativo ───────────────────────────────────────────────────────────────
  { href: "/planos", label: "Planos Formativos", icon: BookOpen, section: "Formativo", breadcrumb: "section", actions: () => ({ novo: "Novo Plano", editar: "Editar Plano" }) },
  { href: "/grades", label: "Grades Formativas", icon: Library, section: "Formativo", breadcrumb: "section", actions: () => ({ novo: "Nova Grade", editar: "Editar Grade" }) },
  { href: "/formacoes", label: "Formações", icon: BookOpen, section: "Formativo", breadcrumb: "section", actions: () => ({ novo: "Nova Formação", editar: "Editar Formação" }) },

  // ── Sistema ─────────────────────────────────────────────────────────────────
  { href: "/configuracoes", label: "Configurações", icon: Settings, section: "Sistema", breadcrumb: "simple" },

  // ── Fora do menu (só breadcrumb) ────────────────────────────────────────────
  { href: "/viewer", label: "Visualizador", icon: FileText, section: "Sistema", breadcrumb: "simple", nav: false },
  { href: "/comentarios", label: "Comentários", icon: MessageSquare, section: "Gestão Comunitária", breadcrumb: "section", nav: false },
];

/** Índice por href-base para lookup O(1) (nav + breadcrumb). */
export const ROUTES: Record<string, RouteMeta> = Object.fromEntries(
  ROUTE_LIST.map((r) => [r.href, r]),
);

/** Rótulo final da rota, aplicando a terminologia do tenant quando houver `termo`. */
export function routeLabel(meta: RouteMeta, termos: Termos): string {
  if (meta.termoVerbatim) {
    const v = termos[meta.termoVerbatim];
    return v && v.trim() ? v : meta.label;
  }
  return meta.termo ? `${termos[meta.termo]}s` : meta.label;
}

// ── Breadcrumbs ───────────────────────────────────────────────────────────────

export type BreadcrumbSegment = { label: string; href: string };

const NAMED_ACTIONS = new Set(["novo", "nova", "editar"]);

/** Rótulos das abas do cockpit super-admin — espelham os itens do menu lateral. */
const SUPER_ADMIN_TAB_LABELS: Record<string, string> = {
  "visao-geral": "Visão Geral",
  organizacoes: "Organizações",
  financeiro: "Financeiro",
  cortesias: "Cortesias",
  infraestrutura: "Infraestrutura",
  seguranca: "Segurança",
  lgpd: "LGPD",
  leads: "Leads",
  depoimentos: "Depoimentos",
  conta: "Minha Conta",
};

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Monta a trilha de breadcrumb a partir do `pathname`, derivando rótulos e
 * hierarquia do registro de rotas (fonte única com a navegação). Mantém o
 * tratamento especial do cockpit super-admin e das sub-ações (novo/editar/[id]).
 */
export function buildBreadcrumbs(
  pathname: string,
  termos: Termos,
  tab?: string | null,
): BreadcrumbSegment[] {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return [{ label: "Dashboard", href: "/dashboard" }];

  const root = parts[0];

  // Cockpit super-admin: página única com abas `?tab=` — não vem do registro.
  if (root === "super-admin") {
    const base: BreadcrumbSegment[] = [{ label: "Super Admin", href: "/super-admin" }];
    if (parts.length > 1) {
      if (parts[1] === "organizacoes") {
        base.push({ label: "Organizações", href: "/super-admin?tab=organizacoes" });
        base.push(
          parts[3] === "reset-credenciais"
            ? { label: "Reset de Credenciais", href: pathname }
            : { label: "Detalhes", href: pathname },
        );
      }
      return base;
    }
    const key = tab ?? "visao-geral";
    base.push({ label: SUPER_ADMIN_TAB_LABELS[key] ?? "Visão Geral", href: `/super-admin?tab=${key}` });
    return base;
  }

  const meta = ROUTES[`/${root}`];

  // Rota desconhecida (sem entrada no registro): migalha única capitalizada.
  if (!meta) {
    return [{ label: capitalize(root), href: `/${root}` }];
  }

  const pageLabel = routeLabel(meta, termos);

  // Rota "simple": uma migalha só (Dashboard, Agenda, Configurações, Visualizador).
  if (meta.breadcrumb === "simple") {
    return [{ label: pageLabel, href: `/${root}` }];
  }

  // Rota "section": seção-pai (link) + página, seguida das sub-migalhas.
  const crumbs: BreadcrumbSegment[] = [
    { label: meta.section, href: meta.breadcrumbParentHref ?? `/${root}` },
    { label: pageLabel, href: `/${root}` },
  ];

  if (parts.length === 1) return crumbs;

  const actions = meta.actions?.(termos) ?? {};
  const seg2 = parts[1];

  if (NAMED_ACTIONS.has(seg2)) {
    crumbs.push({ label: actions[seg2] ?? capitalize(seg2), href: pathname });
  } else if (parts.length === 2) {
    // Segmento dinâmico [id]
    crumbs.push({ label: "Detalhes", href: pathname });
  } else {
    // /resource/[id]/editar
    const sub = parts[2];
    crumbs.push({ label: "Detalhes", href: `/${root}/${seg2}` });
    crumbs.push({ label: actions[sub] ?? capitalize(sub), href: pathname });
  }

  return crumbs;
}
