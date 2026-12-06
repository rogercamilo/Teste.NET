import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe, STRIPE_PRICES, isStripeEnabled, type StripePaidPlan, type StripePeriodicidade } from "@/lib/stripe";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { SessionUser as SU } from "@/lib/auth-helpers";
import { TRIAL_DIAS } from "@/lib/trial";

const VALID_PLANS: StripePaidPlan[] = ["BASICO", "INTERMEDIARIO", "AVANCADO"];
const VALID_PERIODICIDADES: StripePeriodicidade[] = ["mensal", "anual"];

export async function POST(req: NextRequest) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (user.role !== "administrador") {
    return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  }
  if (!isStripeEnabled()) {
    return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });
  }

  let parsed: { plano?: string; periodicidade?: string; context?: string };
  try {
    parsed = await req.json() as { plano?: string; periodicidade?: string; context?: string };
  } catch {
    return NextResponse.json({ error: "Corpo da requisição inválido" }, { status: 400 });
  }
  const { plano, periodicidade = "mensal", context } = parsed;

  // Período de teste: sempre Básico Mensal com 10 dias grátis e cartão coletado.
  const isTrial = context === "trial";
  const planoEfetivo = isTrial ? "BASICO" : plano;
  const periodicidadeEfetiva: StripePeriodicidade = isTrial ? "mensal" : (periodicidade as StripePeriodicidade);

  if (!planoEfetivo || !VALID_PLANS.includes(planoEfetivo as StripePaidPlan)) {
    return NextResponse.json({ error: "Plano inválido" }, { status: 400 });
  }
  if (!VALID_PERIODICIDADES.includes(periodicidadeEfetiva)) {
    return NextResponse.json({ error: "Periodicidade inválida" }, { status: 400 });
  }

  const priceKey = periodicidadeEfetiva === "anual" ? (`${planoEfetivo}_ANUAL` as keyof typeof STRIPE_PRICES) : (planoEfetivo as StripePaidPlan);
  const priceId = STRIPE_PRICES[priceKey];
  if (!priceId) {
    return NextResponse.json({ error: `Preço para ${planoEfetivo} (${periodicidadeEfetiva}) não configurado` }, { status: 503 });
  }

  const org = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { id: true, nome: true, stripeCustomerId: true, stripeSubscriptionId: true, status: true, trialExpiresAt: true },
  });
  if (!org) return NextResponse.json({ error: "Organização não encontrada" }, { status: 404 });

  const appUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3000";

  try {
    let customerId = org.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe!.customers.create({
        name: org.nome,
        email: user.email,
        metadata: { organizacaoId: org.id },
      });
      customerId = customer.id;
      await prisma.organizacao.update({
        where: { id: org.id },
        data: { stripeCustomerId: customerId },
      });
    }

    // Org já assinante: um novo Checkout em mode:"subscription" criaria uma SEGUNDA
    // assinatura cobrando em paralelo (a antiga ficaria órfã mas ativa). Troca de
    // plano deve passar pelo Billing Portal, que faz o swap com proration.
    if (org.stripeSubscriptionId) {
      const portalSession = await stripe!.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${appUrl}/configuracoes?tab=plano`,
        ...(process.env.STRIPE_PORTAL_CONFIGURATION_ID
          ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID }
          : {}),
      });
      logAction(
        "stripe_portal_acessado",
        user.id ?? "unknown",
        getClientIp(req),
        { motivo: "troca_de_plano", planoDesejado: plano, periodicidade },
        user.organizacaoId
      );
      return NextResponse.json({ url: portalSession.url });
    }

    // Trial só é honrado quando vem de Configurações — no onboarding o usuário está optando por pagar agora
    const twoDaysFromNow = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const trialEnd =
      !isTrial && context !== "onboarding" &&
      org.status === "TRIAL" && org.trialExpiresAt && org.trialExpiresAt > twoDaysFromNow
        ? Math.floor(org.trialExpiresAt.getTime() / 1000)
        : undefined;

    // O teste e o onboarding voltam para o wizard; os demais, para Configurações.
    const fromOnboarding = isTrial || context === "onboarding";

    const checkoutSession = await stripe!.checkout.sessions.create({
      customer: customerId,
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      allow_promotion_codes: true,
      // Garante a coleta de cartão no teste (padrão do Stripe p/ trials, explícito aqui).
      ...(isTrial ? { payment_method_collection: "always" as const } : {}),
      metadata: { organizacaoId: org.id, plano: planoEfetivo, ...(isTrial ? { trial: "true" } : {}) },
      subscription_data: {
        metadata: { organizacaoId: org.id, ...(isTrial ? { trial: "true" } : {}) },
        ...(isTrial ? { trial_period_days: TRIAL_DIAS } : trialEnd ? { trial_end: trialEnd } : {}),
      },
      success_url: fromOnboarding
        ? `${appUrl}/onboarding?checkout=success`
        : `${appUrl}/configuracoes?tab=plano&checkout=success`,
      cancel_url: fromOnboarding
        ? `${appUrl}/onboarding?checkout=cancelled`
        : `${appUrl}/configuracoes?tab=plano&checkout=cancelled`,
    });

    logAction(
      "stripe_checkout_iniciado",
      user.id ?? "unknown",
      getClientIp(req),
      { plano: planoEfetivo, periodicidade: periodicidadeEfetiva, trial: isTrial, checkoutSessionId: checkoutSession.id },
      user.organizacaoId
    );

    return NextResponse.json({ url: checkoutSession.url });
  } catch (err) {
    logError("stripe/checkout", err);
    return NextResponse.json({ error: "Erro ao criar sessão de pagamento" }, { status: 502 });
  }
}
