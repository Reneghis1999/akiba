"use client";

import { CloudOff, Lock, PlugZap, RefreshCw, SearchX, ServerCrash, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/cn";
import { isApiError, type ApiErrorCode } from "@/lib/api-error";
import { Button } from "./button";

/** Says what will appear here and offers the action that fills it. */
export function EmptyState({ title, description, action, className }: { title: string; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-3 px-4 py-8", className)}>
      <div>
        <p className="text-[16px] font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 max-w-md text-[14px] text-ink-soft">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const ICONS: Partial<Record<ApiErrorCode, typeof TriangleAlert>> = {
  network: CloudOff,
  api_unreachable: ServerCrash,
  api_unconfigured: PlugZap,
  endpoint_unavailable: PlugZap,
  forbidden: Lock,
  not_found: SearchX,
};

const TITLES: Partial<Record<ApiErrorCode, string>> = {
  network: "Connexion perdue",
  api_unreachable: "Le serveur AKIBA ne répond pas",
  api_unconfigured: "Serveur non configuré",
  endpoint_unavailable: "Fonction indisponible sur ce serveur",
  forbidden: "Accès refusé",
  not_found: "Introuvable",
  timeout: "Le serveur est trop lent",
  server: "Erreur du serveur",
};

const FALLBACK = "Une erreur inattendue est survenue. Réessayez, puis prévenez un administrateur si elle persiste.";

/** Explains an API failure and offers a retry. Never hides it behind placeholder data. */
export function ErrorState({ error, onRetry, className, compact }: { error: unknown; onRetry?: () => void; className?: string; compact?: boolean }) {
  const code: ApiErrorCode = isApiError(error) ? error.code : "unknown";
  const Icon = ICONS[code] ?? TriangleAlert;
  const title = TITLES[code] ?? "Impossible d'afficher ces données";
  const message = isApiError(error) ? error.message : FALLBACK;
  const retryable = !["forbidden", "not_found", "endpoint_unavailable", "api_unconfigured"].includes(code);

  return (
    <div role="alert" className={cn("flex gap-3 rounded-panel border border-line-strong bg-paper", compact ? "p-3" : "p-4", className)}>
      <Icon className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">{title}</p>
        {message.replace(/\.$/, "") !== title && <p className="mt-0.5 text-ink-soft">{message}</p>}
        {onRetry && retryable && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            <RefreshCw className="size-3.5" aria-hidden /> Réessayer
          </Button>
        )}
      </div>
    </div>
  );
}

const TONES = {
  info: "border-royal/20 bg-royal-wash text-royal-deep",
  warning: "border-brass/25 bg-brass-wash text-brass-deep",
  danger: "border-danger/25 bg-danger-wash text-danger",
  success: "border-success/25 bg-success-wash text-success",
};

export function InlineNotice({ tone = "info", title, children, className }: { tone?: keyof typeof TONES; title?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-control border px-3 py-2.5 text-[14px]", TONES[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? "mt-0.5" : undefined}>{children}</div>}
    </div>
  );
}
