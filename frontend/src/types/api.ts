/**
 * AKIBA API contract — mirrors the Django REST Framework serializers in
 * `backend/<app>/serializers.py`, served under `/api/v1/`.
 * The OpenAPI schema is available at `/api/schema/` (Swagger: `/api/docs/`).
 *
 * DRF serialises DecimalField values as strings ("1500.00") and UUID keys as strings.
 */

export type UUID = string;
/** Decimal serialised by DRF, e.g. "1500.00". Never do float maths on it. */
export type DecimalString = string;
/** ISO-8601 datetime, e.g. "2026-12-17T09:41:00.123456+00:00". */
export type ISODateTime = string;
/** ISO date, e.g. "1990-05-21". */
export type ISODate = string;

/* ---------------------------------------------------------------- users */

export type UserRole = "ADMIN" | "AGENT";

/** users.serializers.UserSerializer — `GET /auth/me/`, `/users/` */
export interface User {
  id: UUID;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  /** Someone else chose the password: the API serves nothing else until it is replaced. */
  must_change_password: boolean;
  last_login: ISODateTime | null;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export type CurrentUser = User;
export type Agent = User;

/** UserSummarySerializer — embedded in clients and transactions. */
export interface UserSummary {
  id: UUID;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  role: UserRole;
}

/** `POST /auth/login/` */
export interface LoginResponse {
  access: string;
  refresh: string;
  user: User;
}

/** `POST /users/` (ADMIN) */
export interface CreateAgentPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  role: UserRole;
}

/** `PATCH /users/{id}/` (ADMIN). The role is fixed at creation; the status has its own endpoints. */
export interface UpdateAgentPayload {
  first_name?: string;
  last_name?: string;
  email?: string;
}

/** `GET /users/{id}/activity/` (ADMIN) */
export interface AgentActivity {
  user_id: UUID;
  clients_created: number;
  transactions_count: number;
  deposits_count: number;
  withdrawals_count: number;
  transfers_count: number;
  deposits_total: DecimalString;
  withdrawals_total: DecimalString;
  transfers_total: DecimalString;
  today_transactions: number;
  today_deposits: DecimalString;
  today_withdrawals: DecimalString;
  today_transfers: DecimalString;
  last_transaction_at: ISODateTime | null;
  last_login: ISODateTime | null;
  daily_activity: DailyActivity[];
}

/* -------------------------------------------------------------- clients */

export type Gender = "MALE" | "FEMALE";
export type IdentityDocumentType = "NATIONAL_ID" | "PASSPORT";

export interface WalletSummary {
  id: UUID;
  balance: DecimalString;
  updated_at: ISODateTime;
}

/** clients.serializers.ClientSerializer */
export interface Client {
  id: UUID;
  first_name: string;
  last_name: string;
  full_name: string;
  gender: Gender;
  birth_date: ISODate;
  phone_number: string;
  email: string | null;
  address: string;
  identity_document_type: IdentityDocumentType;
  identity_document_number: string;
  is_active: boolean;
  created_by: UserSummary;
  wallet: WalletSummary;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

/** ClientSummarySerializer — embedded in wallets and transactions. */
export interface ClientSummary {
  id: UUID;
  first_name: string;
  last_name: string;
  full_name: string;
  phone_number: string;
  is_active: boolean;
}

export interface CreateClientPayload {
  first_name: string;
  last_name: string;
  gender: Gender;
  birth_date: ISODate;
  phone_number: string;
  email?: string | null;
  address: string;
  identity_document_type: IdentityDocumentType;
  identity_document_number: string;
}

/** Fields the API accepts on PATCH. Identity fields are refused after creation. */
export interface UpdateClientPayload {
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  email?: string | null;
  address?: string;
  is_active?: boolean;
}

export const IMMUTABLE_CLIENT_FIELDS = [
  "gender",
  "birth_date",
  "identity_document_type",
  "identity_document_number",
] as const;

/* -------------------------------------------------------------- wallets */

/** wallets.serializers.WalletSerializer — `GET /wallets/`, `/clients/{id}/wallet/` */
export interface Wallet {
  id: UUID;
  client: ClientSummary;
  balance: DecimalString;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

/* --------------------------------------------------------- transactions */

/** What an operator can ask for. */
export type OperationType = "DEPOSIT" | "WITHDRAWAL" | "TRANSFER_OUT";
/** TRANSFER_IN is the recipient's side, written by Django together with the sender's. */
export type TransactionType = OperationType | "TRANSFER_IN";

/** The other client of a transfer, possibly registered by another agent: a name and the last four digits. */
export interface Counterparty {
  full_name: string;
  phone_ending: string;
}

/** `GET /clients/{id}/recipients/?search=`: own clients by name or phone, any other client by complete number only. */
export interface Recipient {
  id: UUID;
  full_name: string;
  phone_number: string;
  is_active: boolean;
}

/** transactions.serializers.TransactionSerializer */
export interface Transaction {
  id: UUID;
  reference: string;
  transaction_type: TransactionType;
  amount: DecimalString;
  balance_before: DecimalString;
  balance_after: DecimalString;
  client: ClientSummary;
  /** Set for transfers only. Both sides share the same reference. */
  counterparty: Counterparty | null;
  wallet: UUID;
  performed_by: UserSummary;
  created_at: ISODateTime;
}

/** `POST /transactions/deposit/`, `/transactions/withdraw/` and `/transactions/transfer/` */
export interface OperationPayload {
  client_id: UUID;
  /** Transfers only. */
  recipient_id?: UUID;
  amount: DecimalString;
}

/** `POST /transactions/preview/`: figures of the recap, calculated by Django. Writes nothing. */
export interface OperationPreview {
  client: ClientSummary;
  counterparty: Counterparty | null;
  transaction_type: OperationType;
  amount: DecimalString;
  balance_before: DecimalString;
  balance_after: DecimalString;
}

/* ------------------------------------------------------------ documents */

/** `GET /clients/{id}/statement/`: the complete period, never a page of it. */
export interface Statement {
  client: ClientSummary;
  wallet: UUID;
  date_from: ISODate;
  date_to: ISODate;
  opening_balance: DecimalString;
  total_deposits: DecimalString;
  total_withdrawals: DecimalString;
  total_transfers_in: DecimalString;
  total_transfers_out: DecimalString;
  /** Deposits and transfers received. */
  total_in: DecimalString;
  /** Withdrawals and transfers sent. */
  total_out: DecimalString;
  closing_balance: DecimalString;
  in_count: number;
  out_count: number;
  count: number;
  generated_at: ISODateTime;
  generated_by: UserSummary;
  /** Oldest first. */
  transactions: Transaction[];
}

/* ------------------------------------------------------------ dashboard */

export interface DailyActivity {
  date: ISODate;
  deposits: DecimalString;
  withdrawals: DecimalString;
  transfers: DecimalString;
  /** A transfer counts once. */
  count: number;
}

/** `GET /dashboard/` — global for ADMIN, the agent's portfolio for AGENT. */
export interface DashboardData {
  scope: "global" | "agent";
  generated_at: ISODateTime;
  business_date: ISODate;
  total_clients: number;
  active_clients: number;
  total_wallets: number;
  total_balance: DecimalString;
  total_transactions: number;
  total_deposits: DecimalString;
  total_withdrawals: DecimalString;
  total_transfers: DecimalString;
  /** Wallets total at midnight: opening + deposits − withdrawals + net transfers = total_balance. */
  today_opening_balance: DecimalString;
  today_deposits: DecimalString;
  today_withdrawals: DecimalString;
  today_deposits_count: number;
  today_withdrawals_count: number;
  /** Received minus sent, signed. Always zero for ADMIN: a transfer stays inside AKIBA. */
  today_net_transfers: DecimalString;
  today_transactions: number;
  daily_activity: DailyActivity[];
  recent_clients: Client[];
  recent_transactions: Transaction[];
}

/* ----------------------------------------------------------- pagination */

/** DRF PageNumberPagination (page_size 10, `page_size` param, max 100). */
export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
