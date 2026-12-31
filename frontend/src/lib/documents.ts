import { api, apiFile } from "./api";
import type { Statement } from "@/types/api";

export interface Period {
  /** Inclusive local dates (YYYY-MM-DD, Africa/Lome). */
  date_from: string;
  date_to: string;
}

/** `GET /api/v1/clients/{id}/statement/` */
export const getStatement = (clientId: string, period: Period) =>
  api<Statement>(`clients/${clientId}/statement`, { query: { ...period }, timeoutMs: 40_000 });

/** `GET /api/v1/clients/{id}/statement/pdf/` or `/csv/`: written by Django from the same data. */
export const downloadStatement = async (clientId: string, period: Period, format: "pdf" | "csv") =>
  save(await apiFile(`clients/${clientId}/statement/${format}`, { ...period }));

/** `GET /api/v1/transactions/{id}/receipt/` */
export const downloadReceipt = async (transactionId: string) => save(await apiFile(`transactions/${transactionId}/receipt`));

function save({ blob, filename }: { blob: Blob; filename: string }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
