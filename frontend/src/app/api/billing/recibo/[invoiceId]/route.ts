import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { stripe, isStripeEnabled } from "@/lib/stripe";
import { logError } from "@/lib/audit-log";
import { SessionUser } from "@/lib/auth-helpers";
import { renderReciboPdf } from "@/lib/billing/recibo-template";

function fmtData(tsSegundos: number): string {
  return new Date(tsSegundos * 1000).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function fmtMoeda(cents: number, currency: string): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: (currency || "brl").toUpperCase(),
  });
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ invoiceId: string }> }) {
  const session = await auth();
  const user = session?.user as SessionUser | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (user.role !== "administrador") return NextResponse.json({ error: "Acesso negado" }, { status: 403 });
  if (!isStripeEnabled()) return NextResponse.json({ error: "Stripe não configurado" }, { status: 503 });

  const { invoiceId } = await params;

  const org = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { nome: true, stripeCustomerId: true },
  });
  if (!org?.stripeCustomerId) return NextResponse.json({ error: "Sem assinatura" }, { status: 404 });

  try {
    const invoice = await stripe!.invoices.retrieve(invoiceId);
    // Anti-IDOR: a fatura TEM que pertencer ao customer desta organização.
    if ((invoice.customer as string) !== org.stripeCustomerId) {
      return NextResponse.json({ error: "Não encontrado" }, { status: 404 });
    }
    if (invoice.status !== "paid") {
      return NextResponse.json({ error: "Fatura não paga" }, { status: 400 });
    }

    const pagoEm = invoice.status_transitions?.paid_at ?? invoice.created;
    const linha = invoice.lines.data[0];
    const periodo = linha?.period
      ? `${fmtData(linha.period.start)} a ${fmtData(linha.period.end)}`
      : null;

    // Forma de pagamento com bandeira + 4 dígitos (best-effort, isolado: se a
    // estrutura da fatura/cobrança variar na API, mantém o rótulo genérico sem
    // quebrar o recibo). Caminho dahlia: invoice.payments → payment_intent →
    // latest_charge → payment_method_details.card.
    let formaPagamento = "Cartão de crédito";
    try {
      const full = await stripe!.invoices.retrieve(invoiceId, {
        expand: ["payments.data.payment.payment_intent.latest_charge"],
      });
      const pi = full.payments?.data?.[0]?.payment?.payment_intent;
      const charge = pi && typeof pi !== "string" ? pi.latest_charge : null;
      const card = charge && typeof charge !== "string" ? charge.payment_method_details?.card : null;
      if (card?.last4) {
        const bandeira = card.brand ? card.brand.charAt(0).toUpperCase() + card.brand.slice(1) : "Cartão";
        formaPagamento = `${bandeira} •••• ${card.last4}`;
      }
    } catch (err) {
      logError("billing/recibo card-detail", err);
    }

    const pdf = await renderReciboPdf({
      numero: invoice.number ?? invoice.id ?? invoiceId,
      dataPagamento: fmtData(pagoEm),
      clienteNome: org.nome,
      clienteEmail: invoice.customer_email,
      descricao: linha?.description ?? "Assinatura Formattio",
      valorFormatado: fmtMoeda(invoice.amount_paid, invoice.currency),
      formaPagamento,
      periodo,
      geradoEm: new Date().toLocaleDateString("pt-BR"),
    });

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="recibo-formattio-${invoice.number ?? invoiceId}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logError("billing/recibo GET", err);
    return NextResponse.json({ error: "Falha ao gerar recibo" }, { status: 502 });
  }
}
