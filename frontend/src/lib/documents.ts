import { formatDateTime, fullName, TYPE_LABEL } from "./format";
import { formatAmount } from "./money";
import { A4, PdfDocument, hex } from "./pdf";
import type { StatementPeriod, StatementSummary } from "./statement";
import type { Client, Transaction } from "@/types/api";

const C = {
  prune: hex("#492D3B"),
  pruneDeep: hex("#30202A"),
  signal: hex("#D74740"),
  sand: hex("#E8D9C4"),
  sandLight: hex("#F5EFE6"),
  ink: hex("#30272B"),
  muted: hex("#796E70"),
  line: hex("#E6DCD1"),
  success: hex("#2F6B4F"),
};

/** Everything a receipt may show — only fields actually returned by the API. */
export interface ReceiptData {
  transaction: Transaction;
  client: Pick<Client, "first_name" | "last_name" | "phone_number"> | null;
  /** Shown only when the performer is the current user (no users endpoint for others). */
  agentName: string | null;
  generatedAt: Date;
}

export function receiptRows(d: ReceiptData): { label: string; value: string; mono?: boolean }[] {
  const t = d.transaction;
  return [
    { label: "Référence", value: t.id, mono: true },
    { label: "Date et heure", value: formatDateTime(t.created_at) },
    { label: "Type d'opération", value: TYPE_LABEL[t.transaction_type] },
    ...(d.client ? [{ label: "Client", value: fullName(d.client) }, { label: "Téléphone", value: d.client.phone_number }] : []),
    { label: "Identifiant client", value: t.client, mono: true },
    { label: "Identifiant wallet", value: t.wallet, mono: true },
    { label: "Agent", value: d.agentName ?? `Identifiant ${t.performed_by}`, mono: !d.agentName },
  ];
}

function brandHeader(page: ReturnType<PdfDocument["addPage"]>, width: number, title: string, subtitle: string) {
  page.rect(0, 0, width, 92, C.pruneDeep);
  // Mark: rounded square approximated by a square, "A" strokes and the red slot
  page.rect(40, 28, 34, 34, C.prune);
  page.line(48, 56, 57, 35, C.sandLight, 3.2);
  page.line(57, 35, 66, 56, C.sandLight, 3.2);
  page.rect(51, 47, 12, 3.4, C.signal);
  page.text(84, 52, "akiba", { size: 22, font: "bold", color: C.sandLight });
  page.text(width - 40, 44, title, { size: 13, font: "bold", color: C.sandLight, align: "right" });
  page.text(width - 40, 61, subtitle, { size: 8.5, color: C.sand, align: "right" });
}

export function buildReceiptPdf(d: ReceiptData): Uint8Array {
  const doc = new PdfDocument(A4);
  const page = doc.addPage();
  const W = doc.width;
  const t = d.transaction;
  const deposit = t.transaction_type === "DEPOSIT";

  brandHeader(page, W, deposit ? "REÇU DE DÉPÔT" : "REÇU DE RETRAIT", "Document opérationnel AKIBA");

  page.text(40, 136, "MONTANT", { size: 8, font: "bold", color: C.muted });
  page.text(40, 172, formatAmount(t.amount), { size: 30, font: "bold", color: deposit ? C.success : C.pruneDeep });
  page.text(40, 192, deposit ? "Crédité sur le portefeuille du client" : "Débité du portefeuille du client", { size: 9.5, color: C.muted });

  let y = 232;
  page.line(40, y - 14, W - 40, y - 14, C.pruneDeep, 1);
  for (const row of receiptRows(d)) {
    page.text(40, y, row.label, { size: 9.5, color: C.muted });
    page.text(W - 40, y, row.value, { size: row.mono ? 8.5 : 10, font: row.mono ? "mono" : "bold", color: C.ink, align: "right" });
    page.line(40, y + 9, W - 40, y + 9, C.line, 0.6, [2, 2]);
    y += 28;
  }

  y += 16;
  page.rect(40, y, W - 80, 52, C.sandLight);
  page.text(52, y + 21, "Opération validée par le serveur AKIBA. Elle ne peut être ni modifiée ni supprimée.", { size: 8.5, color: C.ink });
  page.text(52, y + 36, "Solde avant / après : non communiqué par l'API au moment de l'émission.", { size: 8.5, color: C.muted });

  y += 110;
  page.text(40, y, "Signature de l'agent", { size: 8.5, color: C.muted });
  page.text(W / 2 + 10, y, "Signature du client", { size: 8.5, color: C.muted });
  page.line(40, y + 40, W / 2 - 20, y + 40, C.line, 0.8);
  page.line(W / 2 + 10, y + 40, W - 40, y + 40, C.line, 0.8);

  page.line(40, A4.height - 52, W - 40, A4.height - 52, C.line, 0.6);
  page.text(40, A4.height - 36, `Émis le ${formatDateTime(d.generatedAt.toISOString())}`, { size: 7.5, color: C.muted });
  page.text(W - 40, A4.height - 36, "akiba · épargne, réserve de valeur", { size: 7.5, color: C.muted, align: "right" });

  return doc.build({ title: `Reçu AKIBA ${t.id}` });
}

export interface StatementMeta {
  client: Client;
  walletId?: string;
  period: StatementPeriod;
  generatedAt: Date;
  /** true when the API only returned the current agent's own operations */
  agentScoped: boolean;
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
  page.text(left, y, fullName(meta.client), { size: 16, font: "bold", color: C.pruneDeep });
  y += 16;
  page.text(left, y, `${meta.client.phone_number}  ·  Client ${meta.client.id}`, { size: 8.5, color: C.muted });
  if (meta.walletId) {
    y += 12;
    page.text(left, y, `Wallet ${meta.walletId}`, { size: 8.5, color: C.muted });
  }

  // Totals ledger
  y += 26;
  const colW = (right - left) / 4;
  const totals = [
    { label: "OPÉRATIONS", value: String(summary.count) },
    { label: "TOTAL DÉPÔTS", value: formatAmount(summary.totalDeposits) },
    { label: "TOTAL RETRAITS", value: formatAmount(summary.totalWithdrawals) },
    { label: "FLUX NET", value: formatAmount(summary.netFlow, { signed: true }) },
  ];
  page.rect(left, y, right - left, 50, C.sandLight);
  totals.forEach((tot, i) => {
    const x = left + i * colW + 12;
    page.text(x, y + 19, tot.label, { size: 7, font: "bold", color: C.muted });
    page.text(x, y + 37, tot.value, { size: 11, font: "bold", color: C.ink });
  });
  y += 72;

  const header = () => {
    page.line(left, y - 12, right, y - 12, C.pruneDeep, 1);
    page.text(left, y, "DATE", { size: 7.5, font: "bold", color: C.muted });
    page.text(left + 110, y, "RÉFÉRENCE", { size: 7.5, font: "bold", color: C.muted });
    page.text(left + 340, y, "TYPE", { size: 7.5, font: "bold", color: C.muted });
    page.text(right, y, "MONTANT", { size: 7.5, font: "bold", color: C.muted, align: "right" });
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
    page.text(left + 110, y, t.id, { size: 7, font: "mono", color: C.muted });
    page.text(left + 340, y, TYPE_LABEL[t.transaction_type], { size: 8.5, color: C.ink });
    page.text(right, y, `${dep ? "+" : "-"}${formatAmount(t.amount)}`, { size: 9, font: "monoBold", color: dep ? C.success : C.ink, align: "right" });
    page.line(left, y + 6, right, y + 6, C.line, 0.4);
    y += 19;
  }

  y += 14;
  if (y > H - 120) {
    page = doc.addPage();
    y = 60;
  }
  const notes = [
    meta.agentScoped
      ? "Périmètre : opérations effectuées par l'agent connecté uniquement (règle d'accès du backend)."
      : "Périmètre : toutes les opérations du portefeuille renvoyées par l'API.",
    "Soldes d'ouverture et de clôture : non fournis par l'API ; le flux net n'est pas un solde.",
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
