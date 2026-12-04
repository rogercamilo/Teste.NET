import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  console.warn("[stripe] STRIPE_SECRET_KEY não configurada — Stripe desabilitado.");
}

// Fixamos deliberadamente a versão de API validada em produção (compra real
// R$97). O SDK v23 traz os tipos da "2026-11-18.endive"; manter a dahlia é um
// override suportado pelo Stripe — o cast só silencia o literal. Trocar a versão
// de API é decisão separada (exige reteste de checkout+webhook reais).
export const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2026-08-26.dahlia" as Stripe.LatestApiVersion,
    })
  : null;

// Price IDs configurados no Stripe Dashboard (definidos via env vars)
export const STRIPE_PRICES = {
  BASICO: process.env.STRIPE_PRICE_BASICO ?? "",
  INTERMEDIARIO: process.env.STRIPE_PRICE_INTERMEDIARIO ?? "",
  AVANCADO: process.env.STRIPE_PRICE_AVANCADO ?? "",
  BASICO_ANUAL: process.env.STRIPE_PRICE_BASICO_ANUAL ?? "",
  INTERMEDIARIO_ANUAL: process.env.STRIPE_PRICE_INTERMEDIARIO_ANUAL ?? "",
  AVANCADO_ANUAL: process.env.STRIPE_PRICE_AVANCADO_ANUAL ?? "",
} as const;

export type StripePaidPlan = "BASICO" | "INTERMEDIARIO" | "AVANCADO";
export type StripePeriodicidade = "mensal" | "anual";

export function isStripeEnabled(): boolean {
  return stripe !== null;
}
