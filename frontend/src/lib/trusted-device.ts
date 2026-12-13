/**
 * Dispositivo confiável ("lembrar deste aparelho") para o MFA.
 *
 * Após verificar o 2º fator no login, o usuário pode confiar no navegador por
 * TRUSTED_TTL_DIAS dias — nesse período o login pula o código do app. O cookie
 * httpOnly carrega um token OPACO de alta entropia; no banco guardamos só o
 * HASH (sha-256) + expiração. Revogável deletando a linha (Configurações ou
 * reset de admin). Não há segredo compartilhado: roubo do hash no banco não
 * permite forjar o cookie (pré-imagem do sha-256).
 */

import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";

export const TRUSTED_COOKIE = "mfa_trusted";
export const TRUSTED_TTL_DIAS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Lê um cookie do header "cookie" de uma Request (usado dentro do authorize). */
export function lerCookie(request: Request | undefined, nome: string): string | undefined {
  const header = request?.headers.get("cookie");
  if (!header) return undefined;
  for (const parte of header.split(";")) {
    const i = parte.indexOf("=");
    if (i === -1) continue;
    if (parte.slice(0, i).trim() === nome) return decodeURIComponent(parte.slice(i + 1).trim());
  }
  return undefined;
}

/** Resume o user-agent num rótulo curto para a pessoa reconhecer o aparelho. */
export function rotuloDispositivo(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  const so =
    /Windows/i.test(ua) ? "Windows" :
    /iPhone|iPad|iOS/i.test(ua) ? "iOS" :
    /Android/i.test(ua) ? "Android" :
    /Mac/i.test(ua) ? "macOS" :
    /Linux/i.test(ua) ? "Linux" : "Dispositivo";
  const nav =
    /Edg/i.test(ua) ? "Edge" :
    /Chrome/i.test(ua) ? "Chrome" :
    /Firefox/i.test(ua) ? "Firefox" :
    /Safari/i.test(ua) ? "Safari" : "navegador";
  return `${nav} em ${so}`;
}

/**
 * Cria um dispositivo confiável e retorna o token OPACO para gravar no cookie.
 * O token nunca é persistido — só o hash.
 */
export async function criarDispositivoConfiavel(
  usuarioId: string,
  organizacaoId: string,
  userAgent: string | null | undefined,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TRUSTED_TTL_DIAS * 24 * 60 * 60 * 1000);
  await prisma.trustedDevice.create({
    data: {
      usuarioId,
      organizacaoId,
      tokenHash: hashToken(token),
      label: rotuloDispositivo(userAgent),
      expiresAt,
    },
  });
  return { token, expiresAt };
}

/**
 * Verifica se o token do cookie corresponde a um dispositivo confiável válido
 * DESTE usuário (não expirado). Atualiza lastUsedAt. true = pode pular o 2º fator.
 */
export async function verificarDispositivoConfiavel(
  usuarioId: string,
  token: string,
): Promise<boolean> {
  const device = await prisma.trustedDevice.findFirst({
    where: { usuarioId, tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
    select: { id: true },
  });
  if (!device) return false;
  await prisma.trustedDevice.update({
    where: { id: device.id },
    data: { lastUsedAt: new Date() },
  });
  return true;
}

/** Revoga um dispositivo específico (dono só pode revogar o próprio). */
export async function revogarDispositivo(usuarioId: string, deviceId: string): Promise<boolean> {
  const res = await prisma.trustedDevice.deleteMany({ where: { id: deviceId, usuarioId } });
  return res.count === 1;
}

/** Revoga TODOS os dispositivos do usuário (ao desativar MFA, trocar senha ou reset de admin). */
export async function revogarTodosDispositivos(usuarioId: string): Promise<void> {
  await prisma.trustedDevice.deleteMany({ where: { usuarioId } });
}

/** Lista dispositivos confiáveis ativos do usuário (para Configurações). */
export async function listarDispositivos(usuarioId: string) {
  return prisma.trustedDevice.findMany({
    where: { usuarioId, expiresAt: { gt: new Date() } },
    select: { id: true, label: true, criadoEm: true, lastUsedAt: true, expiresAt: true },
    orderBy: { lastUsedAt: "desc" },
  });
}
