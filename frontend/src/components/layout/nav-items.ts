import {
  Bot,
  Building2,
  DollarSign,
  Gift,
  Home,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  MessageSquareQuote,
  Rocket,
  Server,
  Settings,
  Shield,
  Sparkles,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import type { TipoOrganizacao } from "@/types";
import { ROUTES, routeLabel, sectionRank, type Termos } from "./routes";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
  exact?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Conjuntos de rotas por papel, NA ORDEM de exibição. Os metadados (rótulo,
 * ícone, seção, terminologia, guards) vêm do registro único em `routes.ts` —
 * aqui define-se apenas QUAIS rotas cada papel enxerga. O agrupamento por seção e
 * a ordem canônica (Principal → Formativo → Gestão Comunitária → Sistema) são
 * impostos por `buildGroups`/`sectionRank`, não pela ordem deste array.
 */
const ROTAS_GESTAO = [
  "/dashboard", "/agenda", "/relatorios",
  "/grupos-formacao", "/formandos", "/documentos", "/jornada-vocacional",
  "/vocacional", "/formacao-especifica", "/livro-registro", "/livro-promessas", "/vitrine",
  "/planos", "/grades", "/formacoes",
  "/configuracoes",
];

/** Formador Comunitário — acesso restrito à sua morada. */
const ROTAS_FORMADOR = [
  "/dashboard", "/agenda", "/relatorios",
  "/formandos", "/jornada-vocacional",
  "/planos", "/grades", "/formacoes",
  "/configuracoes",
];

/** Formador Pedagógico — especialista de conteúdo (sem Gestão Comunitária). */
const ROTAS_PEDAGOGICO = [
  "/dashboard", "/agenda",
  "/planos", "/grades", "/formacoes",
  "/configuracoes",
];

/**
 * Super Admin — acesso global à plataforma. O cockpit é uma página única com
 * régua de abas; cada item faz deep-link via `?tab=`. Permanece estático (não é
 * rota de tenant e não participa do registro `routes.ts`).
 */
export const navGroupsSuperAdmin: NavGroup[] = [
  {
    label: "Principal",
    items: [{ title: "Visão Geral", href: "/super-admin?tab=visao-geral", icon: LayoutDashboard }],
  },
  {
    label: "Negócio",
    items: [
      { title: "Organizações", href: "/super-admin?tab=organizacoes", icon: Building2 },
      { title: "Financeiro", href: "/super-admin?tab=financeiro", icon: DollarSign },
      { title: "Cortesias", href: "/super-admin?tab=cortesias", icon: Gift },
      { title: "Leads", href: "/super-admin?tab=leads", icon: Sparkles },
      { title: "Acesso antecipado", href: "/super-admin?tab=acesso-antecipado", icon: Rocket },
      { title: "Depoimentos", href: "/super-admin?tab=depoimentos", icon: MessageSquareQuote },
    ],
  },
  {
    label: "Plataforma",
    items: [
      { title: "Infraestrutura", href: "/super-admin?tab=infraestrutura", icon: Server },
      { title: "Segurança", href: "/super-admin?tab=seguranca", icon: Lock },
      { title: "LGPD", href: "/super-admin?tab=lgpd", icon: Shield },
      { title: "Suporte", href: "/super-admin/suporte", icon: LifeBuoy },
      { title: "Mira (curadoria)", href: "/super-admin/assistente", icon: Bot },
    ],
  },
  {
    label: "Sistema",
    items: [
      { title: "Minha Conta", href: "/super-admin?tab=conta", icon: UserCog },
      { title: "Configurações", href: "/configuracoes", icon: Settings },
    ],
  },
];

/**
 * Agrupa uma lista de rotas (por href) em `NavGroup[]`: resolve cada href no
 * registro, aplica os guards de tipo de org / capability vocacional, bucketiza
 * por seção (preservando a ordem da lista dentro de cada seção) e ordena as
 * seções pela ordem canônica. Seções que ficam vazias após os guards são
 * omitidas.
 */
/** Capacidades opcionais do tenant que gated itens do menu (ver `requiredCapability`). */
export interface NavCapabilities {
  vocacional: boolean;
  formacaoEspecifica: boolean;
}

function buildGroups(
  hrefs: string[],
  termos: Termos,
  tipoOrg: TipoOrganizacao | null | undefined,
  caps: NavCapabilities,
): NavGroup[] {
  const bySection = new Map<string, NavItem[]>();
  for (const href of hrefs) {
    const meta = ROUTES[href];
    if (!meta) continue;
    if (meta.requiredTipoOrg && !(tipoOrg != null && meta.requiredTipoOrg.includes(tipoOrg))) continue;
    if (meta.requiredCapability && !caps[meta.requiredCapability]) continue;
    const arr = bySection.get(meta.section) ?? [];
    arr.push({ title: routeLabel(meta, termos), href: meta.href, icon: meta.icon });
    bySection.set(meta.section, arr);
  }
  return [...bySection.entries()]
    .map(([label, items]) => ({ label, items }))
    .sort((a, b) => sectionRank(a.label) - sectionRank(b.label));
}

/**
 * Resolve os grupos de navegação para um usuário: escolhe o conjunto de rotas por
 * papel, aplica guards + terminologia (via registro único) e impõe a ordem
 * canônica das seções. Para o Formador Comunitário, injeta a "Visão Geral" da sua
 * morada no topo da Gestão Comunitária. Fonte única usada pelo `AppSidebar` e pelo
 * `CommandPalette` (Cmd-K).
 */
export function resolveNavGroups(opts: {
  role: string;
  grupoFormacaoId?: string | null;
  termoGrupoFormacao: string;
  termoFormando: string;
  termoFormacaoEspecifica?: string;
  tipoOrg: TipoOrganizacao | null | undefined;
  vocacionalOk: boolean;
  formacaoEspecificaOk?: boolean;
}): NavGroup[] {
  const { role, grupoFormacaoId, termoGrupoFormacao, termoFormando, termoFormacaoEspecifica, tipoOrg, vocacionalOk, formacaoEspecificaOk } = opts;

  if (role === "super_admin") return navGroupsSuperAdmin;

  const termos: Termos = { grupoFormacao: termoGrupoFormacao, formando: termoFormando, formacaoEspecifica: termoFormacaoEspecifica };
  const caps: NavCapabilities = { vocacional: vocacionalOk, formacaoEspecifica: formacaoEspecificaOk ?? false };

  if (role === "formador_pedagogico") {
    return buildGroups(ROTAS_PEDAGOGICO, termos, tipoOrg, caps);
  }

  // Fundador reutiliza a navegação de gestão (nav completa); o que muda é o
  // DASHBOARD (executivo), não o menu.
  const isGestao = role === "formador_geral" || role === "administrador" || role === "fundador";
  if (isGestao) {
    return buildGroups(ROTAS_GESTAO, termos, tipoOrg, caps);
  }

  // Formador Comunitário — injeta "Visão Geral" da morada no topo da seção.
  const groups = buildGroups(ROTAS_FORMADOR, termos, tipoOrg, caps);
  if (grupoFormacaoId) {
    const gc = groups.find((g) => g.label === "Gestão Comunitária");
    if (gc) {
      gc.items = [
        { title: "Visão Geral", href: `/grupos-formacao/${grupoFormacaoId}`, icon: Home },
        ...gc.items,
      ];
    }
  }
  return groups;
}
