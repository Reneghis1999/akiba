"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowDownLeft, ArrowLeft, ArrowRightLeft, ArrowUpRight, Check, FileDown } from "lucide-react";

import { Figure } from "@/components/ui/amount";
import { Button, ButtonLink } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { Equation, operationTerms } from "@/components/ui/equation";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState, InlineNotice } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { useDownloadReceipt, usePerformOperation, usePreviewOperation, useWallet } from "@/hooks/queries";
import { isApiError } from "@/lib/api-error";
import { cn } from "@/lib/cn";
import { formatDateTime, formatPhone } from "@/lib/format";
import { uuid4 } from "@/lib/id";
import { formatAmount, parseAmountInput } from "@/lib/money";
import type { Client, OperationPreview, OperationType, Recipient, Transaction } from "@/types/api";
import { AmountInput } from "./amount-input";
import { RecipientPicker } from "./recipient-picker";

const PRESETS = ["5 000", "10 000", "25 000", "50 000", "100 000"];

/** A second Enter pressed by reflex must not confirm a recap nobody has read. */
const CONFIRM_DELAY_MS = 500;

/** The whole work area takes the colour of the operation: nobody confirms a withdrawal believing it is a deposit. */
const OPERATIONS = {
  DEPOSIT: {
    label: "Dépôt",
    noun: "dépôt",
    icon: ArrowDownLeft,
    button: "primary",
    area: "bg-royal-wash",
    tab: "bg-royal-wash text-royal-deep",
    chip: "bg-royal text-paper",
    check: "Recomptez les espèces reçues avant de confirmer.",
  },
  WITHDRAWAL: {
    label: "Retrait",
    noun: "retrait",
    icon: ArrowUpRight,
    button: "withdrawal",
    area: "bg-brass-wash",
    tab: "bg-brass-wash text-brass-deep",
    chip: "bg-brass text-paper",
    check: "Vérifiez la pièce d'identité avant de remettre les espèces.",
  },
  // Ink on white: no cash changes hands.
  TRANSFER_OUT: {
    label: "Transfert",
    noun: "transfert",
    icon: ArrowRightLeft,
    button: "transfer",
    area: "border-2 border-ink bg-paper",
    tab: "bg-ink text-paper",
    chip: "bg-paper text-ink",
    check: "Vérifiez la pièce d'identité de l'expéditeur, puis faites-lui confirmer le nom et le numéro du bénéficiaire.",
  },
} as const;
const TYPES = Object.keys(OPERATIONS) as OperationType[];

/**
 * Amount, recap, confirmation, result.
 *
 * Every figure comes from Django: the recap is the answer of `transactions/preview`,
 * the result is the recorded transaction (the sender's side for a transfer). One Idempotency-Key is created per recap,
 * so confirming again after a network cut can never move the money twice.
 */
export function OperationFlow({
  client,
  initialType = "DEPOSIT",
  onDone,
  onCancel,
  onNext,
}: {
  client: Client;
  initialType?: OperationType;
  onDone?: (tx: Transaction) => void;
  onCancel?: () => void;
  /** Label and action of the button offered after the result, next to "same client". */
  onNext?: { label: string; run: () => void };
}) {
  const wallet = useWallet(client.id);
  const preview = usePreviewOperation();
  const perform = usePerformOperation();
  const receipt = useDownloadReceipt();
  const { notify } = useToast();

  const amountId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const recipientRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const key = useRef<string | null>(null);
  const busy = useRef(false);
  const recapShownAt = useRef(0);

  const [type, setType] = useState<OperationType>(initialType);
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [recipientMissing, setRecipientMissing] = useState(false);
  const [raw, setRaw] = useState("");
  const [refusal, setRefusal] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [recap, setRecap] = useState<OperationPreview | null>(null);
  const [result, setResult] = useState<Transaction | null>(null);

  const step = result ? "result" : recap ? "recap" : "amount";
  const operation = OPERATIONS[type];
  const { noun } = operation;
  const transfer = type === "TRANSFER_OUT";
  const areaClass = cn("p-4 md:p-6", operation.area);

  useEffect(() => {
    // The recipient search is only on screen while nobody is chosen.
    if (step === "amount") (recipientRef.current ?? amountRef.current)?.focus();
    if (step === "recap") confirmRef.current?.focus();
    if (step === "result") resultRef.current?.focus();
  }, [step, type, recipient]);

  const refuse = (error: unknown) => {
    if (isApiError(error) && (error.code === "validation" || error.code === "conflict" || error.code === "not_found")) setRefusal(error.message);
    else setFailure(error);
  };

  const review = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preview.isPending) return;
    setFailure(null);
    if (transfer && !recipient) {
      setRecipientMissing(true);
      return recipientRef.current?.focus();
    }
    if (!raw.trim()) return setRefusal(`Saisissez le montant du ${noun}.`);
    const amount = parseAmountInput(raw);
    if (!amount) return setRefusal("Montant illisible : des chiffres, avec deux décimales au plus.");
    setRefusal(null);
    try {
      const figures = await preview.mutateAsync({ type, payload: { client_id: client.id, recipient_id: transfer ? recipient?.id : undefined, amount } });
      key.current = uuid4();
      recapShownAt.current = performance.now();
      setRecap(figures);
    } catch (error) {
      refuse(error);
      amountRef.current?.focus();
    }
  };

  const confirm = async () => {
    if (busy.current || !recap || !key.current || performance.now() - recapShownAt.current < CONFIRM_DELAY_MS) return;
    busy.current = true;
    setFailure(null);
    try {
      const tx = await perform.mutateAsync({ type, payload: { client_id: client.id, recipient_id: transfer ? recipient?.id : undefined, amount: recap.amount }, idempotencyKey: key.current });
      key.current = null;
      setResult(tx);
      onDone?.(tx);
    } catch (error) {
      if (isApiError(error) && ["validation", "conflict", "not_found", "forbidden"].includes(error.code)) {
        // Refused by a rule: nothing was written, go back to the amount.
        key.current = null;
        setRecap(null);
        void wallet.refetch();
        refuse(error);
      } else {
        // Unknown outcome: the recap and its key stay, confirming again is safe.
        setFailure(error);
      }
    } finally {
      busy.current = false;
    }
  };

  const edit = () => {
    key.current = null;
    setFailure(null);
    setRecap(null);
  };

  const restart = () => {
    edit();
    setRaw("");
    setRecipient(null);
    setRefusal(null);
    setResult(null);
  };

  if (result) {
    return (
      <div className={cn(areaClass, "rounded-panel")}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-success text-paper">
            <Check className="size-6" aria-hidden />
          </span>
          <div>
            <h2 ref={resultRef} tabIndex={-1} className="text-[20px] leading-tight font-semibold outline-none">
              {operation.label} enregistré
            </h2>
            <p className="text-ink-soft">
              {result.client.full_name}
              {result.counterparty && ` à ${result.counterparty.full_name}`}, le {formatDateTime(result.created_at)}
            </p>
          </div>
        </div>
        <Equation terms={operationTerms(result)} className="mt-5 rounded-control bg-paper p-1" />
        <DataList className="mt-1 px-1" items={[{ label: "Référence", value: result.reference, mono: true }]} />
        <div className="mt-4 flex flex-wrap gap-2">
          {onNext && (
            <Button size="lg" onClick={onNext.run} className="max-sm:w-full">
              {onNext.label}
            </Button>
          )}
          <Button size="lg" variant={onNext ? "outline" : "primary"} onClick={restart} className="max-sm:w-full">
            Autre opération pour ce client
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="ghost"
            className="hover:bg-paper"
            loading={receipt.isPending}
            onClick={() => receipt.mutate(result.id, { onError: (e) => notify({ tone: "error", title: "Reçu non téléchargé", description: e.message }) })}
          >
            {!receipt.isPending && <FileDown className="size-4" aria-hidden />} Télécharger le reçu
          </Button>
          <ButtonLink href={`/dashboard/documents/receipts/${result.id}`} variant="ghost" className="hover:bg-paper">
            Voir et imprimer le reçu
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (recap) {
    return (
      <div className={cn(areaClass, "rounded-panel")} data-operation-locked={perform.isPending || failure !== null || undefined}>
        <h2 className="text-[20px] leading-tight font-semibold">
          {recap.counterparty ? `Transfert à ${recap.counterparty.full_name}` : `${operation.label} pour ${recap.client.full_name}`}
        </h2>
        <p className="mt-1 text-ink-soft">{operation.check}</p>
        {recap.counterparty && recipient && (
          <DataList
            className="mt-4 border-y border-line-strong"
            items={[
              { label: "Expéditeur", value: <PersonLine name={recap.client.full_name} phone={recap.client.phone_number} /> },
              { label: "Bénéficiaire", value: <PersonLine name={recap.counterparty.full_name} phone={recipient.phone_number} /> },
            ]}
          />
        )}
        <Equation terms={operationTerms(recap)} className="mt-5 rounded-control bg-paper p-1" />
        <p className="mt-4 text-[13px] text-ink-soft">Une opération confirmée est définitive : elle ne peut être ni modifiée ni supprimée.</p>
        {failure !== null && (
          <div className="mt-4 flex flex-col gap-2">
            <ErrorState error={failure} compact />
            <InlineNotice tone="warning">Vous pouvez confirmer de nouveau : si le {noun} a déjà été enregistré, il ne sera pas compté deux fois.</InlineNotice>
          </div>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" size="lg" onClick={edit} disabled={perform.isPending}>
            <ArrowLeft className="size-4" aria-hidden /> Corriger
          </Button>
          <Button
            ref={confirmRef}
            size="lg"
            variant={operation.button}
            className="sm:flex-1"
            onClick={confirm}
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            loading={perform.isPending}
          >
            {perform.isPending ? "Enregistrement en cours" : `Confirmer le ${noun} de ${formatAmount(recap.amount)}`}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={review} noValidate>
      <div role="radiogroup" aria-label="Opération" className="flex gap-1">
        {TYPES.map((value) => {
          const t = OPERATIONS[value];
          const Icon = t.icon;
          const on = type === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                setType(value);
                setRefusal(null);
                setRecipientMissing(false);
              }}
              className={cn("flex h-12 items-center justify-center gap-2.5 rounded-t-panel px-5 max-sm:px-2 text-[16px] font-medium max-sm:flex-1", on ? t.tab : "text-ink-soft hover:bg-rail hover:text-ink")}
            >
              <span className={cn("grid size-6 place-items-center rounded-control max-sm:hidden", on ? t.chip : "bg-muted")}>
                <Icon className="size-4" aria-hidden />
              </span>
              {t.label}
            </button>
          );
        })}
      </div>

      <div className={cn(areaClass, "rounded-b-panel sm:rounded-tr-panel", type !== TYPES[0] && "sm:rounded-tl-panel")}>
        {transfer && (
          <div className="mb-5">
            <p className="mb-1.5 font-medium" aria-hidden>
              Bénéficiaire
            </p>
            <RecipientPicker
              clientId={client.id}
              value={recipient}
              inputRef={recipientRef}
              invalid={recipientMissing}
              onChange={(r) => {
                setRecipient(r);
                setRecipientMissing(false);
              }}
            />
            {recipientMissing && (
              <p role="alert" className="mt-1 text-danger">
                Choisissez le bénéficiaire du transfert.
              </p>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <label htmlFor={amountId} className="font-medium">
            Montant du {noun}
          </label>
          <span className="flex items-baseline gap-1.5 text-[13px] text-ink-soft">
            Solde
            {wallet.data ? <Figure value={wallet.data.balance} className="text-[16px] text-ink" /> : wallet.isError ? " indisponible" : <Skeleton className="inline-block h-4 w-20" />}
          </span>
        </div>
        <AmountInput
          ref={amountRef}
          id={amountId}
          value={raw}
          onChange={(v) => {
            setRaw(v);
            setRefusal(null);
          }}
          invalid={!!refusal}
          aria-describedby={`${amountId}-message`}
          className="mt-1.5"
        />
        <div id={`${amountId}-message`} role={refusal ? "alert" : undefined} className="mt-1.5 min-h-5 text-danger">
          {refusal}
        </div>
        <div className="mt-1 flex flex-wrap gap-1.5" aria-label="Montants fréquents" role="group">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setRaw(p.replace(" ", "\u00a0"));
                setRefusal(null);
                amountRef.current?.focus();
              }}
              className="tabular h-9 rounded-control border border-control bg-paper px-3 text-[13px] hover:bg-canvas max-lg:h-11"
            >
              {p}
            </button>
          ))}
        </div>

        {failure !== null && <ErrorState className="mt-4" compact error={failure} />}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
          {onCancel && (
            <Button variant="outline" size="lg" onClick={onCancel}>
              Annuler
            </Button>
          )}
          <Button type="submit" size="lg" variant={operation.button} className="sm:flex-1" loading={preview.isPending}>
            Vérifier avant de confirmer
          </Button>
        </div>
      </div>
    </form>
  );
}

function PersonLine({ name, phone }: { name: string; phone: string }) {
  return (
    <>
      <span className="block font-semibold">{name}</span>
      <span className="tabular block text-[13px] text-ink-soft">{formatPhone(phone)}</span>
    </>
  );
}

/** Shown instead of the form when the client cannot operate. */
export function InactiveClientNotice() {
  return (
    <InlineNotice tone="warning" title="Client désactivé">
      Aucune opération n&apos;est possible. Réactivez le client depuis sa fiche pour reprendre les opérations.
    </InlineNotice>
  );
}
