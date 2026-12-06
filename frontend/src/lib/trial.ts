/** Duração do período de teste, em dias. */
export const TRIAL_DIAS = 10;
/** A partir de quantos dias restantes o aviso NA TELA (banner + modal) é exibido. */
export const TRIAL_AVISO_DIAS = 5;
/**
 * A partir de quantos dias restantes o aviso POR E-MAIL é disparado. Menor que a
 * janela da tela (5) de propósito: o cliente vê o aviso na tela com antecedência
 * e só nos últimos dias passa a receber e-mail — reduzindo o incômodo por e-mail.
 */
export const TRIAL_EMAIL_AVISO_DIAS = 3;
/** Preço mensal do Básico exibido no aviso de cobrança automática (R$). */
export const TRIAL_PLANO_BASICO_PRECO = 97;

/** Dias inteiros restantes até uma data (nunca negativo). Função pura. */
export function calcularDiasRestantes(data: Date | null): number {
  if (!data) return 0;
  return Math.max(0, Math.ceil((data.getTime() - Date.now()) / 86_400_000));
}
