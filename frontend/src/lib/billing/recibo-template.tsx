import React from "react";
import { Document, Page, Text, View, Image, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { FORMATTIO_LOGO_DATA_URL } from "./formattio-logo";

const CLAY = "#B25433";
const INK = "#111827";
const MUTED = "#6b7280";

// Emissor (plataforma). Dados legais da entidade operadora da Formattio.
const RAZAO_SOCIAL = "Kairós Soluções em Tecnologia";
const CNPJ = "51.779.466/0001-78";
const CIDADE_UF = "Fortaleza/CE";

export interface ReciboDados {
  /** Número do recibo (number da fatura Stripe, ou id como fallback). */
  numero: string;
  dataPagamento: string;
  clienteNome: string;
  clienteEmail?: string | null;
  descricao: string;
  valorFormatado: string;
  formaPagamento?: string | null;
  periodo?: string | null;
  geradoEm: string;
}

const s = StyleSheet.create({
  page: {
    paddingTop: 54,
    paddingBottom: 72,
    paddingHorizontal: 54,
    backgroundColor: "#ffffff",
    fontFamily: "Helvetica",
    fontSize: 10,
    color: INK,
  },
  header: { marginBottom: 24 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 42, height: 42, objectFit: "contain" },
  wordmark: { fontSize: 22, fontFamily: "Helvetica-Bold", color: CLAY, letterSpacing: 0.5 },
  subtitle: { fontSize: 10, color: MUTED, marginTop: 2 },
  divider: { borderBottomWidth: 2, borderBottomColor: CLAY, marginTop: 12 },
  docTitle: { fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 18, marginBottom: 2 },
  docMeta: { fontSize: 9, color: MUTED, marginBottom: 14 },
  sectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#374151",
    marginTop: 14,
    marginBottom: 6,
    paddingBottom: 3,
    borderBottomWidth: 0.5,
    borderBottomColor: "#d1d5db",
    textTransform: "uppercase",
  },
  row: { flexDirection: "row", marginBottom: 5, alignItems: "flex-start" },
  label: { fontFamily: "Helvetica-Bold", fontSize: 9, color: MUTED, width: 150, flexShrink: 0 },
  value: { flex: 1, fontSize: 10, color: INK, lineHeight: 1.4 },
  totalBox: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#faf3f0",
    borderWidth: 0.5,
    borderColor: CLAY,
    borderRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  totalLabel: { fontSize: 11, fontFamily: "Helvetica-Bold", color: "#374151" },
  totalValue: { fontSize: 16, fontFamily: "Helvetica-Bold", color: CLAY },
  note: {
    marginTop: 22,
    borderWidth: 0.5,
    borderColor: "#d1d5db",
    borderRadius: 3,
    padding: 10,
    backgroundColor: "#f9fafb",
  },
  noteText: { fontSize: 8, color: MUTED, lineHeight: 1.5 },
  footer: {
    position: "absolute",
    bottom: 28,
    left: 54,
    right: 54,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 0.5,
    borderTopColor: "#e5e7eb",
    paddingTop: 6,
  },
  footerText: { fontSize: 7, color: "#9ca3af" },
});

function Campo({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{label}:</Text>
      <Text style={s.value}>{value || "—"}</Text>
    </View>
  );
}

function ReciboDoc({ d }: { d: ReciboDados }) {
  return (
    <Document title={`Recibo ${d.numero} — Formattio`} author="Formattio">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View style={s.brandRow}>
            <Image src={FORMATTIO_LOGO_DATA_URL} style={s.logo} />
            <View>
              <Text style={s.wordmark}>Formattio</Text>
              <Text style={s.subtitle}>Gestão da jornada formativa</Text>
            </View>
          </View>
          <View style={s.divider} />
        </View>

        <Text style={s.docTitle}>Recibo de pagamento</Text>
        <Text style={s.docMeta}>
          Recibo nº {d.numero} · Pagamento em {d.dataPagamento}
        </Text>

        <Text style={s.sectionTitle}>Cliente</Text>
        <Campo label="Organização" value={d.clienteNome} />
        <Campo label="E-mail" value={d.clienteEmail} />

        <Text style={s.sectionTitle}>Detalhes da cobrança</Text>
        <Campo label="Descrição" value={d.descricao} />
        <Campo label="Período" value={d.periodo} />
        <Campo label="Forma de pagamento" value={d.formaPagamento} />
        <Campo label="Data do pagamento" value={d.dataPagamento} />

        <View style={s.totalBox}>
          <Text style={s.totalLabel}>Valor pago</Text>
          <Text style={s.totalValue}>{d.valorFormatado}</Text>
        </View>

        <View style={s.note}>
          <Text style={s.noteText}>
            Comprovante de pagamento emitido pela Formattio. Pagamento processado com segurança
            via Stripe. Este recibo confirma o pagamento da assinatura e não substitui documento
            fiscal (nota fiscal de serviço), quando aplicável.
          </Text>
        </View>

        <View style={s.footer} fixed>
          <Text style={s.footerText}>
            {RAZAO_SOCIAL} · CNPJ {CNPJ} · {CIDADE_UF}
          </Text>
          <Text style={s.footerText}>Gerado em {d.geradoEm}</Text>
        </View>
      </Page>
    </Document>
  );
}

/** Renderiza o recibo de pagamento em PDF (Buffer) sob a marca Formattio. */
export async function renderReciboPdf(dados: ReciboDados): Promise<Buffer> {
  return renderToBuffer(<ReciboDoc d={dados} />);
}
