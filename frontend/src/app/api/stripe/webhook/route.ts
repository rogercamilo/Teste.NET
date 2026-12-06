import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { logAction, logError } from "@/lib/audit-log";

export const dynamic = "force-dynamic";

async function getRawBody(req: NextRequest): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  const reader = req.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function POST(req: NextRequest) {
  if (!stripe) return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!signature || !webhookSecret) {
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    const rawBody = await getRawBody(req);
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    logError("stripe webhook signature", err);
    return NextResponse.json({ error: "Webhook inválido" }, { status: 400 });
  }

  // Idempotência: registra o event.id antes de processar — rejeita replays silenciosamente
  try {
    await prisma.processedWebhookEvent.create({ data: { id: event.id } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      return NextResponse.json({ received: true });
    }
    throw e;
  }

  try {
    await handleEvent(event);
  } catch (err) {
    logError("stripe webhook handleEvent", err, { eventType: event.type });
    // Remove idempotency record so Stripe can retry this event
    await prisma.processedWebhookEvent.delete({ where: { id: event.id } }).catch(() => {});
    return NextResponse.json({ error: "Erro interno" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

type PaidPlan = "BASICO" | "INTERMEDIARIO" | "AVANCADO" | "PERSONALIZADO";

function resolvePlan(priceId: string): PaidPlan | null {
  const map: Record<string, PaidPlan> = {
    [process.env.STRIPE_PRICE_BASICO ?? ""]:              "BASICO",
    [process.env.STRIPE_PRICE_BASICO_ANUAL ?? ""]:        "BASICO",
    [process.env.STRIPE_PRICE_INTERMEDIARIO ?? ""]:       "INTERMEDIARIO",
    [process.env.STRIPE_PRICE_INTERMEDIARIO_ANUAL ?? ""]: "INTERMEDIARIO",
    [process.env.STRIPE_PRICE_AVANCADO ?? ""]:            "AVANCADO",
    [process.env.STRIPE_PRICE_AVANCADO_ANUAL ?? ""]:      "AVANCADO",
  };
  return map[priceId] ?? null;
}

// Capacidade contratada só é imposta no PERSONALIZADO self-service. Para os demais
// planos (ou PERSONALIZADO gerido pelo time, sem `usuarios` no metadata) retorna
// null, deixando o teto por conta de lib/plan-limits.
function parseUsuariosContratados(plano: PaidPlan, raw: string | undefined): number | null {
  if (plano !== "PERSONALIZADO" || !raw) return null;
  const n = parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Extrai período/intervalo da assinatura. Na API 2026 (dahlia) o
// current_period_end saiu do objeto Subscription e vive no ITEM.
function extrairPeriodo(sub: Stripe.Subscription): {
  assinaturaRenovaEm: Date | null;
  assinaturaIntervalo: string | null;
} {
  const item = sub.items.data[0];
  return {
    assinaturaRenovaEm: item?.current_period_end ? new Date(item.current_period_end * 1000) : null,
    assinaturaIntervalo: item?.price.recurring?.interval ?? null,
  };
}

// Último instante do mês de expiração do cartão. Guardamos só esta data derivada —
// nunca o PAN/CVV (minimização LGPD; checkout hospedado, fora do escopo PCI).
// expMonth é 1-12: new Date(ano, expMonth, 0) = dia 0 do mês seguinte = último dia.
function cartaoParaData(expMonth: number, expYear: number): Date {
  return new Date(expYear, expMonth, 0, 23, 59, 59, 999);
}

// Reconcilia o estado da org a partir da assinatura do Stripe (created/updated).
// Mapeia: active→ATIVO, trialing→TRIAL (guarda trial_end), demais→SUSPENSO. No fim
// do teste o Stripe cobra e envia status "active", convertendo em Básico pago.
async function handleSubscriptionChange(sub: Stripe.Subscription) {
  const org = await prisma.organizacao.findFirst({
    where: { stripeCustomerId: sub.customer as string },
    select: { id: true },
  });
  if (!org) return;

  const priceId = sub.items.data[0]?.price.id;
  // Planos com price_data dinâmico (PERSONALIZADO) não têm priceId no mapa —
  // usamos o metadata da subscription como fallback.
  const plano =
    (priceId ? resolvePlan(priceId) : null) ??
    ((sub.metadata?.plano as PaidPlan | undefined) || null);

  const pago = sub.status === "active";
  const trialing = sub.status === "trialing";
  // Carência no dunning: `past_due` mantém ATIVO (acesso preservado) enquanto os
  // Smart Retries do Stripe ainda tentam cobrar — o banner de dunning já avisa.
  // Só suspende quando os retries esgotam (unpaid/canceled/incomplete_expired...).
  const emCarencia = sub.status === "past_due";
  const novoStatus =
    pago || emCarencia
      ? ("ATIVO" as const)
      : trialing
      ? ("TRIAL" as const)
      : ("SUSPENSO" as const);

  await prisma.organizacao.update({
    where: { id: org.id },
    data: {
      status: novoStatus,
      // Renovação/intervalo acompanham cada mudança (alimentam o aviso anual).
      ...extrairPeriodo(sub),
      ...(plano
        ? { planoAssinatura: plano, usuariosContratados: parseUsuariosContratados(plano, sub.metadata?.usuarios) }
        : {}),
      // trialExpiresAt acompanha o ciclo: definido no teste, limpo quando vira pago.
      ...(trialing && sub.trial_end
        ? { trialExpiresAt: new Date(sub.trial_end * 1000) }
        : pago
        ? { trialExpiresAt: null }
        : {}),
      // Cobrança efetivada (active) limpa o dunning; na carência (past_due) o
      // pagamentoFalhouEm é preservado para o banner continuar aparecendo.
      ...(pago ? { pagamentoFalhouEm: null } : {}),
    },
  });
}

async function handleEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const organizacaoId = session.metadata?.organizacaoId;
      const plano = session.metadata?.plano as PaidPlan | undefined;

      if (!organizacaoId || !plano) break;

      // Capacidade contratada só vale para PERSONALIZADO self-service; nos demais
      // planos o teto vem de lib/plan-limits, então zeramos para não ficar stale.
      const usuariosContratados = parseUsuariosContratados(plano, session.metadata?.usuarios);
      // Teste (metadata.trial) nasce como TRIAL; trialExpiresAt chega no evento de
      // subscription (trial_end). Compra normal nasce ATIVO.
      const emTrial = session.metadata?.trial === "true";

      // Período/intervalo + validade do cartão: lidos da assinatura recém-criada
      // (o evento de subscription pode não estar configurado), para já alimentar
      // os avisos anual e de cartão expirando. Expandimos o default_payment_method
      // na mesma chamada — sem custo extra.
      let periodo: { assinaturaRenovaEm: Date | null; assinaturaIntervalo: string | null } = {
        assinaturaRenovaEm: null,
        assinaturaIntervalo: null,
      };
      let cartaoExpiraEm: Date | null = null;
      if (session.subscription && stripe) {
        try {
          const sub = await stripe.subscriptions.retrieve(session.subscription as string, {
            expand: ["default_payment_method"],
          });
          periodo = extrairPeriodo(sub);
          const pm = sub.default_payment_method;
          if (pm && typeof pm !== "string" && pm.card) {
            cartaoExpiraEm = cartaoParaData(pm.card.exp_month, pm.card.exp_year);
          }
        } catch (err) {
          logError("stripe webhook retrieve subscription", err);
        }
      }

      await prisma.organizacao.update({
        where: { id: organizacaoId },
        data: {
          planoAssinatura: plano,
          status: emTrial ? "TRIAL" : "ATIVO",
          stripeSubscriptionId: session.subscription as string,
          usuariosContratados,
          ...periodo,
          // Só grava quando o cartão veio na assinatura; senão o evento
          // payment_method.attached preenche (o PM pode estar só no customer).
          ...(cartaoExpiraEm ? { cartaoExpiraEm } : {}),
          pagamentoFalhouEm: null,
        },
      });
      logAction("stripe_checkout_concluido", "system", undefined, { plano, trial: emTrial }, organizacaoId);
      break;
    }

    case "customer.subscription.created":
    case "customer.subscription.updated": {
      await handleSubscriptionChange(event.data.object as Stripe.Subscription);
      break;
    }

    // Cartão cadastrado/atualizado (troca no portal ou auto-update do Stripe):
    // atualiza a validade para o aviso "cartão expirando" nunca ficar stale.
    case "payment_method.attached":
    case "payment_method.automatically_updated": {
      const pm = event.data.object as Stripe.PaymentMethod;
      if (!pm.customer || !pm.card) break;
      const org = await prisma.organizacao.findFirst({
        where: { stripeCustomerId: pm.customer as string },
        select: { id: true },
      });
      if (!org) break;
      await prisma.organizacao.update({
        where: { id: org.id },
        data: { cartaoExpiraEm: cartaoParaData(pm.card.exp_month, pm.card.exp_year) },
      });
      break;
    }

    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const org = await prisma.organizacao.findFirst({
        where: { stripeCustomerId: sub.customer as string },
        select: { id: true },
      });
      if (!org) break;

      await prisma.organizacao.update({
        where: { id: org.id },
        data: {
          status: "SUSPENSO",
          planoAssinatura: "GRATUITO",
          stripeSubscriptionId: null,
          usuariosContratados: null,
          assinaturaRenovaEm: null,
          assinaturaIntervalo: null,
          cartaoExpiraEm: null,
          pagamentoFalhouEm: null,
        },
      });
      logAction("stripe_assinatura_cancelada", "system", undefined, {}, org.id);
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const org = await prisma.organizacao.findFirst({
        where: { stripeCustomerId: invoice.customer as string },
        select: { id: true },
      });
      if (!org) break;
      // Marca o dunning para o aviso na tela (banner + modal) pedir atualização do cartão.
      await prisma.organizacao.update({
        where: { id: org.id },
        data: { pagamentoFalhouEm: new Date() },
      });
      logAction("stripe_pagamento_falhou", "system", undefined, { invoiceId: invoice.id }, org.id);
      break;
    }

    case "invoice.payment_succeeded": {
      const invoice = event.data.object as Stripe.Invoice;
      const org = await prisma.organizacao.findFirst({
        where: { stripeCustomerId: invoice.customer as string },
        select: { id: true },
      });
      if (!org) break;
      // Reativa conta suspensa por inadimplência ao receber pagamento bem-sucedido
      // e limpa o dunning (aviso de falha de pagamento some da tela).
      await prisma.organizacao.update({
        where: { id: org.id },
        data: { status: "ATIVO", pagamentoFalhouEm: null },
      });
      logAction("stripe_pagamento_recebido", "system", undefined, { invoiceId: invoice.id, amountPaid: invoice.amount_paid }, org.id);
      break;
    }
  }
}
