import { formatDateTime, fullName, TYPE_LABEL } from "./format";
import { formatAmount } from "./money";
import { A4, PdfDocument, hex } from "./pdf";
import type { StatementPeriod, StatementSummary } from "./statement";
import type { Client, Transaction } from "@/types/api";

const C = {
  graphite: hex("#262626"),
  night: hex("#0A0A0A"),
  emerald: hex("#059669"),
  mist: hex("#E9E9E6"),
  canvas: hex("#F4F4F2"),
  ink: hex("#111111"),
  muted: hex("#63635F"),
  line: hex("#E2E2DE"),
  success: hex("#047857"),
};

/** Everything a receipt shows comes from the transaction returned by the API. */
export interface ReceiptData {
  transaction: Transaction;
  generatedAt: Date;
}

export function receiptRows(d: ReceiptData): { label: string; value: string; mono?: boolean }[] {
  const t = d.transaction;
  return [
    { label: "Référence", value: t.reference, mono: true },
    { label: "Date et heure", value: formatDateTime(t.created_at) },
    { label: "Type d'opération", value: TYPE_LABEL[t.transaction_type] },
    { label: "Client", value: t.client.full_name },
    { label: "Téléphone", value: t.client.phone_number },
    { label: "Solde avant", value: formatAmount(t.balance_before) },
    { label: "Solde après", value: formatAmount(t.balance_after) },
    { label: "Agent", value: t.performed_by.full_name },
    { label: "Identifiant wallet", value: t.wallet, mono: true },
  ];
}

function brandHeader(page: ReturnType<PdfDocument["addPage"]>, width: number, title: string, subtitle: string) {
  page.rect(0, 0, width, 92, C.night);
  // Mark: rounded square approximated by a square, "A" strokes and the red slot
  page.rect(40, 28, 34, 34, C.graphite);
  page.line(48, 56, 57, 35, C.canvas, 3.2);
  page.line(57, 35, 66, 56, C.canvas, 3.2);
  page.rect(51, 47, 12, 3.4, C.emerald);
  page.text(84, 52, "akiba", { size: 22, font: "bold", color: C.canvas });
  page.text(width - 40, 44, title, { size: 13, font: "bold", color: C.canvas, align: "right" });
  page.text(width - 40, 61, subtitle, { size: 8.5, color: C.mist, align: "right" });
}

export function buildReceiptPdf(d: ReceiptData): Uint8Array {
  const doc = new PdfDocument(A4);
  const page = doc.addPage();
  const W = doc.width;
  const t = d.transaction;
  const deposit = t.transaction_type === "DEPOSIT";

  brandHeader(page, W, deposit ? "REÇU DE DÉPÔT" : "REÇU DE RETRAIT", "Document opérationnel AKIBA");

  page.text(40, 136, "MONTANT", { size: 8, font: "bold", color: C.muted });
  page.text(40, 172, formatAmount(t.amount), { size: 30, font: "bold", color: deposit ? C.success : C.night });
  page.text(40, 192, deposit ? "Crédité sur le portefeuille du client" : "Débité du portefeuille du client", { size: 9.5, color: C.muted });

  let y = 232;
  page.line(40, y - 14, W - 40, y - 14, C.night, 1);
  for (const row of receiptRows(d)) {
    page.text(40, y, row.label, { size: 9.5, color: C.muted });
    page.text(W - 40, y, row.value, { size: row.mono ? 8.5 : 10, font: row.mono ? "mono" : "bold", color: C.ink, align: "right" });
    page.line(40, y + 9, W - 40, y + 9, C.line, 0.6, [2, 2]);
    y += 28;
  }

  y += 16;
  page.rect(40, y, W - 80, 52, C.canvas);
  page.text(52, y + 21, "Opération validée et enregistrée par le serveur AKIBA.", { size: 8.5, color: C.ink });
  page.text(52, y + 36, "Elle ne peut être ni modifiée ni supprimée.", { size: 8.5, color: C.muted });

  y += 110;
  page.text(40, y, "Signature de l'agent", { size: 8.5, color: C.muted });
  page.text(W / 2 + 10, y, "Signature du client", { size: 8.5, color: C.muted });
  page.line(40, y + 40, W / 2 - 20, y + 40, C.line, 0.8);
  page.line(W / 2 + 10, y + 40, W - 40, y + 40, C.line, 0.8);

  page.line(40, A4.height - 52, W - 40, A4.height - 52, C.line, 0.6);
  page.text(40, A4.height - 36, `Émis le ${formatDateTime(d.generatedAt.toISOString())}`, { size: 7.5, color: C.muted });
  page.text(W - 40, A4.height - 36, "akiba · épargne, réserve de valeur", { size: 7.5, color: C.muted, align: "right" });

  return doc.build({ title: `Reçu AKIBA ${t.reference}` });
}

export interface StatementMeta {
  client: Client;
  walletId?: string;
  period: StatementPeriod;
  generatedAt: Date;
}

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export function buildStatementPdf(summary: StatementSummary, meta: StatementMeta): Uint8Array {
  const doc = new PdfDocument(A4);
  const W = doc.width;
  const H = doc.height;
  const left = 40;
  const right = W - 40;
  const fmtPeriod = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });

  let page = doc.addPage();
  brandHeader(page, W, "RELEVÉ DE PORTEFEUILLE", `Période du ${fmtPeriod(meta.period.from)} au ${fmtPeriod(meta.period.to)}`);

  let y = 128;
  page.text(left, y, fullName(meta.client), { size: 16, font: "bold", color: C.night });
  y += 16;
  page.text(left, y, `${meta.client.phone_number}  ·  Client ${meta.client.id}`, { size: 8.5, color: C.muted });
  if (meta.walletId) {
    y += 12;
    page.text(left, y, `Wallet ${meta.walletId}`, { size: 8.5, color: C.muted });
  }

  // Totals ledger
  y += 26;
  const colW5 = (right - left) / 5;
  const totals = [
    { label: "SOLDE D'OUVERTURE", value: formatAmount(summary.openingBalance) },
    { label: "TOTAL DÉPÔTS", value: formatAmount(summary.totalDeposits) },
    { label: "TOTAL RETRAITS", value: formatAmount(summary.totalWithdrawals) },
    { label: "OPÉRATIONS", value: String(summary.count) },
    { label: "SOLDE DE CLÔTURE", value: formatAmount(summary.closingBalance) },
  ];
  page.rect(left, y, right - left, 50, C.canvas);
  totals.forEach((tot, i) => {
    const x = left + i * colW5 + 10;
    page.text(x, y + 19, tot.label, { size: 7, font: "bold", color: C.muted });
    page.text(x, y + 37, tot.value, { size: 11, font: "bold", color: C.ink });
  });
  y += 72;

  const header = () => {
    page.line(left, y - 12, right, y - 12, C.night, 1);
    page.text(left, y, "DATE", { size: 7.5, font: "bold", color: C.muted });
    page.text(left + 105, y, "RÉFÉRENCE", { size: 7.5, font: "bold", color: C.muted });
    page.text(left + 205, y, "TYPE", { size: 7.5, font: "bold", color: C.muted });
    page.text(left + 260, y, "AGENT", { size: 7.5, font: "bold", color: C.muted });
    page.text(right - 105, y, "MONTANT", { size: 7.5, font: "bold", color: C.muted, align: "right" });
    page.text(right, y, "SOLDE APRÈS", { size: 7.5, font: "bold", color: C.muted, align: "right" });
    y += 18;
  };
  header();

  if (summary.transactions.length === 0) {
    page.text(left, y + 4, "Aucune opération sur la période.", { size: 10, color: C.muted });
    y += 20;
  }

  for (const t of summary.transactions) {
    if (y > H - 90) {
      page = doc.addPage();
      y = 60;
      header();
    }
    const dep = t.transaction_type === "DEPOSIT";
    page.text(left, y, formatDateTime(t.created_at), { size: 8.5, color: C.ink });
    page.text(left + 105, y, t.reference, { size: 7.5, font: "mono", color: C.muted });
    page.text(left + 205, y, TYPE_LABEL[t.transaction_type], { size: 8.5, color: C.ink });
    page.text(left + 260, y, truncate(t.performed_by.full_name, 22), { size: 8, color: C.muted });
    page.text(right - 105, y, `${dep ? "+" : "-"}${formatAmount(t.amount)}`, { size: 9, font: "monoBold", color: dep ? C.success : C.ink, align: "right" });
    page.text(right, y, formatAmount(t.balance_after), { size: 8.5, font: "mono", color: C.ink, align: "right" });
    page.line(left, y + 6, right, y + 6, C.line, 0.4);
    y += 19;
  }

  y += 14;
  if (y > H - 120) {
    page = doc.addPage();
    y = 60;
  }
  const notes = [
    "Soldes calculés par le serveur AKIBA (solde avant / après enregistré sur chaque opération).",
    `Généré le ${formatDateTime(meta.generatedAt.toISOString())} à partir de ${summary.count} opération(s) chargée(s) intégralement.`,
  ];
  for (const note of notes) {
    for (const line of PdfDocument.wrap(note, right - left, 8)) {
      page.text(left, y, line, { size: 8, color: C.muted });
      y += 11;
    }
  }

  return doc.build({ title: `Relevé AKIBA ${fullName(meta.client)}` });
}
