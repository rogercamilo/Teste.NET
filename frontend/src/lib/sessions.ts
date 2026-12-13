/**
 * Registro de SESSÕES ATIVAS do painel — habilita "ver sessões" e logout remoto,
 * já que a sessão NextAuth é JWT stateless (sem store nativo).
 *
 * Fluxo: no login, `criarSessao` grava um registro e devolve o `sid`, carimbado
 * no JWT. A revalidação periódica do jwt confere `sessaoAtiva` — se a linha sumiu
 * (revogada), o token é invalidado no próximo ciclo (≤30s). Tokens LEGADOS (sem
 * sid) NÃO são invalidados — tratados como válidos até expirarem.
 */

import { prisma } from "@/lib/prisma";
import { rotuloDispositivo } from "@/lib/trusted-device";
import { anonymizeIp } from "@/lib/audit-log";

/** Cria o registro de sessão e devolve o id (sid) para carimbar no token. */
export async function criarSessao(
  usuarioId: string,
  organizacaoId: string,
  userAgent: string | null | undefined,
  ip: string | null | undefined,
): Promise<string> {
  const s = await prisma.sessaoAtiva.create({
    data: {
      usuarioId,
      organizacaoId,
      label: rotuloDispositivo(userAgent),
      ip: anonymizeIp(ip),
    },
    select: { id: true },
  });
  return s.id;
}

/**
 * Confere se a sessão ainda existe (chamado na revalidação periódica do jwt) e
 * atualiza lastSeenAt. Retorna true se válida. Falha-aberto em erro de infra
 * (não derruba a sessão por um hiccup de banco).
 */
export async function sessaoAtiva(sid: string, usuarioId: string): Promise<boolean> {
  try {
    const res = await prisma.sessaoAtiva.updateMany({
      where: { id: sid, usuarioId },
      data: { lastSeenAt: new Date() },
    });
    return res.count > 0;
  } catch {
    return true;
  }
}

/** Lista as sessões ativas do usuário (para a aba Segurança). */
export async function listarSessoes(usuarioId: string) {
  return prisma.sessaoAtiva.findMany({
    where: { usuarioId },
    select: { id: true, label: true, ip: true, criadoEm: true, lastSeenAt: true },
    orderBy: { lastSeenAt: "desc" },
  });
}

/** Revoga uma sessão específica (dono só revoga a própria). */
export async function revogarSessao(usuarioId: string, id: string): Promise<boolean> {
  const res = await prisma.sessaoAtiva.deleteMany({ where: { id, usuarioId } });
  return res.count === 1;
}

/** Revoga TODAS as outras sessões do usuário, exceto a atual (sidAtual). */
export async function revogarOutrasSessoes(usuarioId: string, sidAtual: string): Promise<number> {
  const res = await prisma.sessaoAtiva.deleteMany({
    where: { usuarioId, id: { not: sidAtual } },
  });
  return res.count;
}
