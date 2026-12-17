"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Check, CheckCircle2, FileText, Lock, RotateCcw, UserRound } from "lucide-react";

import { Amount } from "@/components/ui/amount";
import { StatusBadge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, InlineNotice } from "@/components/ui/states";
import { usePerformOperation, useWallet } from "@/hooks/queries";
import { isApiError } from "@/lib/api-error";
import { cn } from "@/lib/cn";
import { formatDateTime, fullName, initials, TYPE_LABEL } from "@/lib/format";
import { uuid4 } from "@/lib/id";
import { formatAmount, MAX_AMOUNT_CENTS, parseAmountInput, toCents } from "@/lib/money";
import type { Client, Transaction, TransactionType } from "@/types/api";

type Step = "details" | "review" | "result";

const PRESETS = ["1000", "5000", "10000", "25000", "50000"];

export function StepRail({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol className="flex items-center gap-2 text-[12px]" aria-label="Étapes">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === current ? "step" : undefined}>
          <span
            className={cn(
              "grid size-5 place-items-center rounded-full font-mono text-[10px] font-semibold",
              i < current ? "bg-graphite text-paper" : i === current ? "bg-emerald text-paper" : "bg-mist text-graphite/60",
            )}
          >
            {i < current ? <Check className="size-3" aria-hidden /> : i + 1}
          </span>
          <span className={cn("hidden sm:inline", i === current ? "font-medium text-ink" : "text-ink-muted")}>{s}</span>
          {i < steps.length - 1 && <span className="h-px w-5 bg-line sm:w-8" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

export function ClientStrip({ client, onChange }: { client: Client; onChange?: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-line pb-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-graphite font-display text-[14px] font-bold text-paper">{initials(client)}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 truncate font-display text-[18px] font-semibold text-ink">
          {fullName(client)} {!client.is_active && <StatusBadge active={false} />}
        </p>
        <p className="truncate text-[13px] text-ink-muted tabular">{client.phone_number} · <span className="font-mono text-[12px]">{client.id.slice(0, 8).toUpperCase()}</span></p>
      </div>
      {onChange && (
        <button onClick={onChange} className="shrink-0 text-[13px] font-medium text-graphite hover:underline">
          Changer
        </button>
      )}
    </div>
  );
}

/**
 * Deposit / withdrawal flow: amount → review → explicit confirmation → result.
 * The server is the only authority on balances and validity; this component
 * warns early and prevents double submission twice over: a local lock against
 * double clicks, and an Idempotency-Key generated when the operation is
 * reviewed, so that a retried request can never be applied twice.
 */
export function OperationFlow({
  client,
  initialType = "DEPOSIT",
  onChangeClient,
  onFinished,
  compact,
}: {
  client: Client;
  initialType?: TransactionType;
  onChangeClient?: () => void;
  onFinished?: (tx: Transaction) => void;
  compact?: boolean;
}) {
  const wallet = useWallet(client.id);
  const create = usePerformOperation();
  const lock = useRef(false);
  const operationKey = useRef<string | null>(null);
  const amountId = useId();
  const confirmId = useId();
  const amountRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>("details");
  const [type, setType] = useState<TransactionType>(initialType);
  const [raw, setRaw] = useState("");
  const [touched, setTouched] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [serverError, setServerError] = useState<unknown>(null);
  const [result, setResult] = useState<Transaction | null>(null);

  useEffect(() => {
    if (step === "details") amountRef.current?.focus();
    if (step === "review") document.getElementById(confirmId)?.focus();
  }, [step, confirmId]);

  const amount = parseAmountInput(raw);
  const cents = amount ? toCents(amount) : null;
  const balanceCents = wallet.data ? toCents(wallet.data.balance) : null;

  let amountError: string | null = null;
  if (raw.trim() && !amount) amountError = "Montant invalide. Utilisez des chiffres, 2 décimales maximum.";
  else if (cents !== null && cents <= 0n) amountError = "Le montant doit être supérieur à zéro.";
  else if (cents !== null && cents > MAX_AMOUNT_CENTS) amountError = `Plafond : ${formatAmount(MAX_AMOUNT_CENTS)} par opération.`;
  else if (type === "WITHDRAWAL" && cents !== null && balanceCents !== null && cents > balanceCents)
    amountError = `Montant supérieur au solde disponible (${formatAmount(balanceCents)}).`;

  const canReview = !!amount && !amountError && !!wallet.data && !wallet.isFetching && client.is_active;
  const deposit = type === "DEPOSIT";

  const goReview = () => {
    if (!canReview) return;
    operationKey.current = uuid4(); // one key per reviewed operation
    setStep("review");
  };

  const submit = async () => {
    if (lock.current || !amount || !operationKey.current) return; // double-click guard
    lock.current = true;
    setServerError(null);
    try {
      const tx = await create.mutateAsync({
        type,
        payload: { client_id: client.id, amount },
        idempotencyKey: operationKey.current,
      });
      operationKey.current = null;
      setResult(tx);
      setStep("result");
      onFinished?.(tx);
    } catch (error) {
      setServerError(error);
      // Refused by the business rules: nothing was written, the key can be dropped.
      // Network failures keep the key, so "Confirmer" again replays safely.
      if (isApiError(error) && (error.code === "validation" || error.code === "conflict")) {
        operationKey.current = null;
        setStep("details");
        setConfirmed(false);
        void wallet.refetch();
      }
    } finally {
      lock.current = false;
    }
  };

  const reset = () => {
    setRaw("");
    setTouched(false);
    setConfirmed(false);
    setServerError(null);
    setResult(null);
    operationKey.current = null;
    create.reset();
    setStep("details");
  };

  const stepIndex = step === "details" ? 0 : step === "review" ? 1 : 2;

  return (
    <div className={cn("rounded-[10px] border border-line bg-paper", compact ? "p-5" : "p-5 md:p-7")}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <StepRail steps={["Montant", "Vérification", "Résultat"]} current={stepIndex} />
        {step !== "result" && <Lock className="size-4 text-ink-muted" aria-label="Validation finale par le serveur" />}
      </div>

      <ClientStrip client={client} onChange={step === "details" ? onChangeClient : undefined} />

      <AnimatePresence mode="wait" initial={false}>
        {step === "details" && (
          <motion.div key="details" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }}>
            <div className="mt-5 flex items-end justify-between gap-4">
              <div>
                <p className="text-[12px] uppercase tracking-[0.14em] text-ink-muted">Solde disponible</p>
                {wallet.isError ? null : wallet.data ? (
                  <Amount value={wallet.data.balance} className="font-display text-[30px] leading-tight font-bold text-night" />
                ) : (
                  <Skeleton className="mt-1 h-8 w-44" />
                )}
              </div>
              {wallet.isFetching && wallet.data && <span className="text-[12px] text-ink-muted">Actualisation…</span>}
            </div>
            {wallet.isError && <ErrorState className="mt-3" compact error={wallet.error} onRetry={() => wallet.refetch()} />}

            <div role="radiogroup" aria-label="Type d'opération" className="mt-6 grid grid-cols-2 gap-2">
              {(["DEPOSIT", "WITHDRAWAL"] as const).map((t) => {
                const Icon = t === "DEPOSIT" ? ArrowDownLeft : ArrowUpRight;
                const selected = type === t;
                return (
                  <button
                    key={t}
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setType(t)}
                    className={cn(
                      "flex items-center gap-3 rounded-[8px] border px-4 py-3.5 text-left transition-colors",
                      selected ? "border-graphite bg-graphite text-paper" : "border-line bg-paper text-ink hover:border-graphite/40",
                    )}
                  >
                    <Icon className={cn("size-5", selected ? "text-mist" : t === "DEPOSIT" ? "text-success" : "text-graphite")} aria-hidden />
                    <span>
                      <span className="block font-semibold">{TYPE_LABEL[t]}</span>
                      <span className={cn("block text-[12px]", selected ? "text-mist/70" : "text-ink-muted")}>
                        {t === "DEPOSIT" ? "Le client remet des espèces" : "Le client reçoit des espèces"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6">
              <label htmlFor={amountId} className="text-[13px] font-medium text-ink">Montant</label>
              <div className="relative mt-1.5">
                <input
                  ref={amountRef}
                  id={amountId}
                  inputMode="decimal"
                  autoComplete="off"
                  value={raw}
                  onChange={(e) => {
                    setRaw(e.target.value);
                    setServerError(null);
                  }}
                  onBlur={() => setTouched(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") goReview();
                  }}
                  placeholder="0"
                  aria-invalid={!!amountError && touched}
                  aria-describedby={`${amountId}-msg`}
                  className={cn(
                    "h-16 w-full rounded-[8px] border bg-paper pr-20 pl-4 font-display text-[32px] font-semibold text-ink tabular outline-none placeholder:text-ink-muted/40 focus:ring-2",
                    amountError && (touched || type === "WITHDRAWAL") ? "border-danger/70 focus:ring-danger/15" : "border-line focus:border-graphite focus:ring-graphite/15",
                  )}
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-semibold tracking-[0.12em] text-ink-muted">FCFA</span>
              </div>
              <p id={`${amountId}-msg`} className={cn("mt-1.5 min-h-5 text-[13px]", amountError && (touched || type === "WITHDRAWAL") ? "text-danger" : "text-ink-muted")} role={amountError ? "alert" : undefined}>
                {amountError && (touched || type === "WITHDRAWAL") ? amountError : amount ? formatAmount(amount) : "Saisissez le montant de l'opération."}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button key={p} onClick={() => setRaw(p)} className="rounded-[4px] border border-line px-2.5 py-1 text-[12.5px] text-ink tabular hover:border-graphite/40 hover:bg-canvas">
                    {formatAmount(`${p}.00`, { currency: false })}
                  </button>
                ))}
              </div>
            </div>

            {serverError !== null && (
              <ErrorState className="mt-5" compact error={serverError} />
            )}

            {!client.is_active && (
              <InlineNotice tone="warning" className="mt-5">
                Ce client est désactivé : le serveur refuse toute opération. Réactivez-le depuis sa fiche.
              </InlineNotice>
            )}

            <Button size="lg" className="mt-6 w-full" disabled={!canReview} onClick={goReview}>
              Vérifier l&apos;opération
            </Button>
          </motion.div>
        )}

        {step === "review" && amount && (
          <motion.div key="review" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.15 }}>
            <div className="mt-5 rounded-[8px] bg-canvas p-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">Récapitulatif</p>
              <p className="mt-3 text-[15px] text-ink">{deposit ? "Dépôt sur le portefeuille de" : "Retrait du portefeuille de"}</p>
              <p className="font-display text-[20px] font-semibold text-night">{fullName(client)}</p>
              <div className="mt-4 border-t border-dashed border-line pt-4">
                <Amount value={amount} className={cn("font-display text-[40px] leading-none font-bold", deposit ? "text-success" : "text-night")} />
              </div>
              <dl className="mt-4 space-y-1.5 text-[13px]">
                <div className="flex justify-between"><dt className="text-ink-muted">Type</dt><dd className="font-medium">{TYPE_LABEL[type]}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Solde disponible (serveur)</dt><dd className="tabular">{wallet.data ? formatAmount(wallet.data.balance) : "—"}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Téléphone</dt><dd className="tabular">{client.phone_number}</dd></div>
              </dl>
            </div>

            <label htmlFor={confirmId} className="mt-5 flex cursor-pointer items-start gap-3 rounded-[8px] border border-line p-4">
              <input id={confirmId} type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-[var(--emerald)]" />
              <span className="text-[14px] leading-snug text-ink">
                {deposit ? (
                  <>Je confirme avoir <strong>reçu {formatAmount(amount)}</strong> en espèces de {client.first_name}.</>
                ) : (
                  <>Je confirme <strong>remettre {formatAmount(amount)}</strong> en espèces à {client.first_name}, après vérification de son identité.</>
                )}
              </span>
            </label>

            {serverError !== null && <ErrorState className="mt-4" compact error={serverError} />}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                variant="ghost"
                onClick={() => {
                  operationKey.current = null;
                  setStep("details");
                }}
                disabled={create.isPending}
              >
                <ArrowLeft className="size-4" aria-hidden /> Modifier
              </Button>
              <Button size="lg" className="flex-1" onClick={submit} disabled={!confirmed} loading={create.isPending}>
                {create.isPending ? "Validation par le serveur…" : `Confirmer le ${deposit ? "dépôt" : "retrait"}`}
              </Button>
            </div>
            <p className="mt-3 text-center text-[12px] text-ink-muted">L&apos;opération est définitive une fois validée. Elle ne pourra être ni modifiée ni supprimée.</p>
          </motion.div>
        )}

        {step === "result" && result && (
          <motion.div key="result" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            <div className="mt-6 flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-success" aria-hidden />
              <div role="status">
                <p className="font-display text-[20px] font-semibold text-ink">{TYPE_LABEL[result.transaction_type]} enregistré</p>
                <p className="text-[13.5px] text-ink-muted">Validé par le serveur le {formatDateTime(result.created_at)}.</p>
              </div>
            </div>

            <dl className="mt-5 divide-y divide-dashed divide-line rounded-[8px] border border-line px-4 text-[13.5px]">
              <div className="flex justify-between gap-4 py-3"><dt className="text-ink-muted">Montant</dt><dd className="font-semibold tabular">{formatAmount(result.amount)}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-ink-muted">Référence</dt><dd className="font-mono text-[13px] font-medium text-night">{result.reference}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-ink-muted">Solde avant</dt><dd className="tabular text-ink-muted">{formatAmount(result.balance_before)}</dd></div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-muted">Nouveau solde</dt>
                <dd className="font-semibold tabular text-night">{formatAmount(result.balance_after)}</dd>
              </div>
            </dl>

            <div className="mt-6 grid gap-2 sm:grid-cols-2">
              <Link href={`/dashboard/receipts/${result.id}`} className={buttonClass("graphite", "lg", "w-full")}>
                <FileText className="size-4" aria-hidden /> Ouvrir le reçu
              </Link>
              <Button variant="outline" size="lg" onClick={reset}>
                <RotateCcw className="size-4" aria-hidden /> Nouvelle opération
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px]">
              <Link href={`/dashboard/transactions/${result.id}`} className="font-medium text-graphite hover:underline">Détail de la transaction</Link>
              <Link href={`/dashboard/clients/${client.id}`} className="inline-flex items-center gap-1 font-medium text-graphite hover:underline"><UserRound className="size-3.5" aria-hidden />Fiche client</Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
