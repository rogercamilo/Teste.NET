/**
 * Códigos de recuperação do MFA — rede de segurança contra travamento.
 *
 * Gerados ao ativar o MFA, exibidos UMA vez e guardados apenas como HASH
 * (sha-256). São de uso único: ao usar um no login, ele é consumido (usedAt).
 * Alta entropia (base32, ~50 bits) torna o sha-256 adequado — não é senha
 * humana, não precisa de KDF lento.
 */

import { createHash, randomInt } from "crypto";
import { prisma } from "@/lib/prisma";

export const RECOVERY_CODE_COUNT = 10;

// Base32 sem caracteres ambíguos (0/O, 1/I/L) — mais fácil de ler/digitar.
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function gerarCodigo(): string {
  let s = "";
  for (let i = 0; i < 10; i++) s += ALFABETO[randomInt(ALFABETO.length)];
  // Formata como XXXXX-XXXXX para leitura.
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}

/** Normaliza para casar independente de maiúsculas/hífen/espaços na digitação. */
export function normalizarCodigo(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hashCodigo(code: string): string {
  return createHash("sha256").update(normalizarCodigo(code)).digest("hex");
}

/**
 * (Re)gera o conjunto de códigos do usuário: apaga os antigos e cria novos.
 * Retorna os códigos em TEXTO para exibição única — nunca persistidos em claro.
 */
export async function regenerarCodigosRecuperacao(
  usuarioId: string,
  organizacaoId: string,
): Promise<string[]> {
  const plain = Array.from({ length: RECOVERY_CODE_COUNT }, gerarCodigo);
  await prisma.$transaction([
    prisma.mfaRecoveryCode.deleteMany({ where: { usuarioId } }),
    prisma.mfaRecoveryCode.createMany({
      data: plain.map((code) => ({
        usuarioId,
        organizacaoId,
        codeHash: hashCodigo(code),
      })),
    }),
  ]);
  return plain;
}

/** Consome um código de recuperação válido (uso único). true se consumiu. */
export async function consumirCodigoRecuperacao(
  usuarioId: string,
  code: string,
): Promise<boolean> {
  const hash = hashCodigo(code);
  const match = await prisma.mfaRecoveryCode.findFirst({
    where: { usuarioId, codeHash: hash, usedAt: null },
    select: { id: true },
  });
  if (!match) return false;
  // updateMany com guarda usedAt: null evita corrida (dois usos simultâneos).
  const res = await prisma.mfaRecoveryCode.updateMany({
    where: { id: match.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return res.count === 1;
}

/** Quantos códigos ainda restam (não usados) — para avisar o usuário. */
export async function contarCodigosRestantes(usuarioId: string): Promise<number> {
  return prisma.mfaRecoveryCode.count({ where: { usuarioId, usedAt: null } });
}

/** Apaga todos os códigos (ao desativar o MFA ou no reset por admin). */
export async function limparCodigosRecuperacao(usuarioId: string): Promise<void> {
  await prisma.mfaRecoveryCode.deleteMany({ where: { usuarioId } });
}
