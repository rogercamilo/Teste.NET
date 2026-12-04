import { cache } from "react";
import { auth } from "@/auth";
import { getOrgBranding } from "@/lib/org-cache";
import { getUserProfile } from "@/lib/current-user";
import type { SessionUser } from "@/lib/auth-helpers";

/**
 * Fonte ÚNICA de sessão no servidor, DEDUPLICADA por request (`React.cache`).
 *
 * Antes, o layout e CADA página chamavam `auth()` de forma independente — o que
 * reexecutava a verificação do JWT e o callback de sessão várias vezes no mesmo
 * request. Passando todos por aqui, `auth()` roda uma vez só por request (o
 * `cache` compartilha o resultado entre layout e página do mesmo render).
 */
export const getAuthSession = cache(async () => auth());

/** Usuário autenticado já tipado como `SessionUser` (ou `null` se deslogado). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await getAuthSession();
  return (session?.user as SessionUser | undefined) ?? null;
});

export type OrgBranding = NonNullable<Awaited<ReturnType<typeof getOrgBranding>>>;

export interface RequestContext {
  user: SessionUser;
  /** Branding/termos do tenant. `null` para super_admin ou sem organizacaoId. */
  org: OrgBranding | null;
  /** Nome + foto atuais lidos do banco (fonte da verdade; o JWT fica defasado). */
  profile: { nome: string; foto: string | null } | null;
}

/**
 * Contexto completo do request para Server Components que precisam de org/perfil
 * além da sessão: sessão + branding do tenant + nome/foto do banco, numa única
 * resolução cacheada. O branding NÃO é buscado para super_admin (sem org de
 * tenant) nem quando falta `organizacaoId`. É o choke-point natural de escopo
 * multi-tenant no servidor.
 */
export const getRequestContext = cache(async (): Promise<RequestContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const [org, profile] = await Promise.all([
    user.organizacaoId && user.role !== "super_admin"
      ? getOrgBranding(user.organizacaoId)
      : Promise.resolve(null),
    getUserProfile(user.id),
  ]);
  return { user, org: org ?? null, profile };
});
