"use client";

import { Fragment, useEffect } from "react";
import Link from "next/link";
import NextImage from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { BookOpen, LogOut, Shield, ShieldCheck, Sparkles, UserCog } from "lucide-react";
import { signOut } from "next-auth/react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn, resolveImageSrc } from "@/lib/utils";
import { resolveNavGroups, type NavGroup } from "./nav-items";
import { useComunidade, useTermos } from "@/lib/data-store";
import { hasVocacionalAccess, hasFormacaoEspecificaAccess } from "@/types";

export interface AppSidebarUser {
  name: string;
  email: string;
  role: string;
  grupoFormacaoId?: string | null;
  foto?: string | null;
}

interface AppSidebarProps {
  user: AppSidebarUser;
  nomePlataforma?: string | null;
}

export function AppSidebar({ user, nomePlataforma }: AppSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { setOpenMobile } = useSidebar();
  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);
  const [comunidade] = useComunidade();
  // Logo carregada client-side via useComunidade para evitar transferir base64 no SSR
  const logo = comunidade.logoUrl ?? null;

  const { grupoFormacao, formando, formador } = useTermos();

  const isFormadorGeral = user.role === "formador_geral";
  const isAdmin = user.role === "administrador";
  const isSuperAdmin = user.role === "super_admin";
  const isFormadorPedagogico = user.role === "formador_pedagogico";
  const isFundador = user.role === "fundador";

  const roleLabel = isSuperAdmin ? "Super Admin" : isFundador ? "Fundador" : isFormadorGeral ? "Formador Geral" : isAdmin ? "Administrador" : isFormadorPedagogico ? "Formador Pedagógico" : formador;
  const RoleIcon = isSuperAdmin ? ShieldCheck : isFundador ? ShieldCheck : isFormadorGeral ? ShieldCheck : isAdmin ? Shield : isFormadorPedagogico ? BookOpen : UserCog;

  const tipoOrg = comunidade.tipoOrganizacao;
  const vocacionalOk = hasVocacionalAccess(tipoOrg, comunidade.vocacionalHabilitado);
  const formacaoEspecificaOk = hasFormacaoEspecificaAccess(comunidade.formacaoEspecificaHabilitado);

  const navGroups: NavGroup[] = resolveNavGroups({
    role: user.role,
    grupoFormacaoId: user.grupoFormacaoId,
    termoGrupoFormacao: grupoFormacao,
    termoFormando: formando,
    termoFormacaoEspecifica: comunidade.termoFormacaoEspecifica,
    tipoOrg,
    vocacionalOk,
    formacaoEspecificaOk,
  });

  // Onde injetar o item da Mira: ANTES de "Gestão Comunitária" (i.e., logo após
  // "Formativo"); se o papel não tiver essa seção, antes de "Sistema"; se nenhuma,
  // `null` → cai no fallback ao fim da nav.
  const miraAnchor = navGroups.some((g) => g.label === "Gestão Comunitária")
    ? "Gestão Comunitária"
    : navGroups.some((g) => g.label === "Sistema")
      ? "Sistema"
      : null;

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2.5 px-2">
          {isSuperAdmin ? (
            <img
              src="/brand/formatio-symbol.svg"
              alt="Formattio"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0"
            />
          ) : logo ? (
            <NextImage
              src={logo}
              alt="Logo"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-lg object-contain bg-muted"
              unoptimized={logo.startsWith("data:")}
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary">
              <span className="text-xs font-bold text-primary-foreground leading-none">Fo</span>
            </div>
          )}
          <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
            {isSuperAdmin ? (
              <>
                <span className="text-sm font-semibold text-foreground leading-tight truncate">Formattio</span>
                <span className="text-xs text-muted-foreground truncate">Plataforma</span>
              </>
            ) : (
              <>
                <span className="text-sm font-semibold text-foreground leading-tight break-words text-center">
                  {nomePlataforma || comunidade.nome || "Formattio"}
                </span>
                {nomePlataforma && (
                  <span className="text-xs text-muted-foreground break-words">
                    {comunidade.nome || ""}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        {navGroups.map((group) => (
          <Fragment key={group.label}>
            {/* Mira IA — item EM DESTAQUE (clay), posicionado ENTRE Formativo e
                Gestão Comunitária; leva à página própria /mira. Oculto p/
                super-admin (que tem o cockpit da plataforma). */}
            {!isSuperAdmin && group.label === miraAnchor && <MiraItem pathname={pathname} />}
            <SidebarGroup className="py-1 gap-1">
              <SidebarGroupLabel className="h-6 font-bold">{group.label}</SidebarGroupLabel>
              <SidebarMenu>
                {group.items.map((item) => {
                  // Itens com deep-link para aba (`/rota?tab=x`, ex.: cockpit do
                  // super-admin): ativo quando a rota bate E a aba corrente bate.
                  // Sem `?tab=` na URL, a aba padrão é "visao-geral".
                  const qIdx = item.href.indexOf("?");
                  let isActive: boolean;
                  if (qIdx !== -1) {
                    const base = item.href.slice(0, qIdx);
                    const itemTab = new URLSearchParams(item.href.slice(qIdx + 1)).get("tab");
                    isActive =
                      pathname === base &&
                      (searchParams.get("tab") ?? "visao-geral") === itemTab;
                  } else {
                    isActive =
                      pathname === item.href ||
                      (!item.exact && pathname.startsWith(item.href + "/"));
                  }
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={isActive}
                        tooltip={item.title}
                        size="sm"
                      >
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          </Fragment>
        ))}
        {/* Fallback: papel sem "Gestão Comunitária"/"Sistema" → Mira ao fim. */}
        {!isSuperAdmin && miraAnchor === null && <MiraItem pathname={pathname} />}
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator />
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton className="h-auto py-2" tooltip={user.name}>
              <Avatar className="h-6 w-6 shrink-0">
                {resolveImageSrc(user.foto) && <AvatarImage src={resolveImageSrc(user.foto)!} alt={user.name} />}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0 group-data-[collapsible=icon]:hidden">
                <span className="text-sm font-medium truncate">{user.name}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <RoleIcon className="h-3 w-3 shrink-0" />
                  {roleLabel}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sair"
              size="sm"
              onClick={async () => {
                // redirect:false + navegação relativa: o redirect interno do
                // next-auth pode absolutizar a URL contra AUTH_URL/NEXTAUTH_URL
                // (host divergente em dev) e a página de login não carregava.
                await signOut({ redirect: false });
                window.location.href = isSuperAdmin ? "/acesso-plataforma" : "/login";
              }}
            >
              <LogOut className="h-4 w-4" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

/**
 * Item EM DESTAQUE da Mira IA no sidebar. Zona própria, destacada das demais:
 * cartão maior (duas linhas), borda + fundo clay e GLOW "neon" (classe
 * `.mira-glow`, em clay — a voltagem de marca reservada à IA; respeita
 * reduced-motion). Divisores acima/abaixo demarcam a área como diferente.
 */
function MiraItem({ pathname }: { pathname: string }) {
  const ativo = pathname === "/mira" || pathname.startsWith("/mira/");
  return (
    <SidebarGroup className="py-1.5">
      <SidebarSeparator className="mb-1.5 group-data-[collapsible=icon]:hidden" />
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton
            render={<Link href="/mira" />}
            isActive={ativo}
            tooltip="Mira IA — sua guia na Formattio"
            className={cn(
              "mira-glow h-auto rounded-xl border border-primary/40 bg-primary/10 py-3 text-primary",
              "hover:bg-primary/15 hover:text-primary data-[active=true]:bg-primary/20 data-[active=true]:text-primary",
            )}
          >
            <Sparkles className="h-6 w-6 shrink-0" />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-lg font-bold tracking-tight">Mira IA</span>
              <span className="text-xs font-medium text-primary/70 group-data-[collapsible=icon]:hidden">
                Assistente
              </span>
            </span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
      <SidebarSeparator className="mt-1.5 group-data-[collapsible=icon]:hidden" />
    </SidebarGroup>
  );
}
