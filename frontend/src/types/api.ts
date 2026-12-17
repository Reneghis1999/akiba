/**
 * AKIBA API contract.
 *
 * These types mirror the Django REST Framework serializers of the
 * reference backend (FLUJO, `apps/<app>/serializers`), which the AKIBA backend
 * is expected to expose under `/api/v1/`. See `frontend/docs/API_CONTRACT.md`.
 *
 * DRF serialises `DecimalField` values as strings ("1500.00") and
 * UUID primary keys as strings.
 */

export type UUID = string;
/** Decimal serialised by DRF, e.g. "1500.00". Never do float maths on it. */
export type DecimalString = string;
/** ISO-8601 datetime, e.g. "2026-12-17T09:41:00.123456Z". */
export type ISODateTime = string;
/** ISO date, e.g. "1990-05-21". */
export type ISODate = string;

/* ---------------------------------------------------------------- users */

export type UserRole = "ADMIN" | "AGENT";

/** `POST /api/v1/auth/login/` → CustomTokenObtainPairSerializer */
export interface LoginResponse {
  access: string;
  refresh: string;
  user: {
    id: UUID;
    email: string;
    first_name: string;
    last_name: string;
    role: UserRole;
  };
}

/** `GET /api/v1/auth/me/` → ProfileSerializer */
export interface CurrentUser {
  id: UUID;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

/**
 * Agent administration — NOT exposed by the backend yet.
 * Proposed contract, see docs/API_CONTRACT.md § "Endpoints manquants".
 */
export interface Agent {
  id: UUID;
  first_name: string;
  last_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface CreateAgentPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  role: UserRole;
}

/* -------------------------------------------------------------- clients */

export type Gender = "MALE" | "FEMALE";
export type IdentityDocumentType = "NATIONAL_ID" | "PASSPORT";

/** ClientSerializer */
export interface Client {
  id: UUID;
  first_name: string;
  last_name: string;
  gender: Gender;
  birth_date: ISODate;
  phone_number: string;
  email: string | null;
  address: string;
  identity_document_type: IdentityDocumentType;
  identity_document_number: string;
  is_active: boolean;
  /** UUID of the user who created the client. */
  created_by: UUID;
  created_at: ISODateTime;
  updated_at: ISODateTime;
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

/**
 * Fields Django lets us PATCH. `gender`, `birth_date`,
 * `identity_document_type` and `identity_document_number`
 * are rejected after creation by ClientSerializer.validate().
 */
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

/** `GET /api/v1/wallets/{client_id}/` → WalletSerializer */
export interface Wallet {
  id: UUID;
  client: UUID;
  balance: DecimalString;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

/* --------------------------------------------------------- transactions */

export type TransactionType = "DEPOSIT" | "WITHDRAWAL";

/** TransactionSerializer */
export interface Transaction {
  id: UUID;
  wallet: UUID;
  client: UUID;
  transaction_type: TransactionType;
  amount: DecimalString;
  /** UUID of the user who performed the operation. */
  performed_by: UUID;
  created_at: ISODateTime;
}

/** `POST /api/v1/transactions/create/` */
export interface CreateTransactionPayload {
  client: UUID;
  transaction_type: TransactionType;
  amount: DecimalString;
}

/* ------------------------------------------------------------ dashboard */

/** `GET /api/v1/dashboard/` → DashboardSerializer */
export interface DashboardData {
  total_clients: number;
  total_wallets: number;
  total_balance: DecimalString;
  today_deposits: DecimalString;
  today_withdrawals: DecimalString;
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
