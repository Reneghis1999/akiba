"use client";

import { AlertTriangle, CloudOff, Lock, PlugZap, RefreshCw, SearchX, ServerCrash } from "lucide-react";

import { cn } from "@/lib/cn";
import { isApiError, type ApiErrorCode } from "@/lib/api-error";
import { Button } from "./button";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-3 border-l-2 border-sand py-6 pl-5", className)}>
      {icon && <div className="text-prune/60">{icon}</div>}
      <div>
        <p className="font-display text-lg font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const ICONS: Partial<Record<ApiErrorCode, typeof AlertTriangle>> = {
  network: CloudOff,
  api_unreachable: ServerCrash,
  api_unconfigured: PlugZap,
  endpoint_unavailable: PlugZap,
  forbidden: Lock,
  not_found: SearchX,
};

const TITLES: Partial<Record<ApiErrorCode, string>> = {
  network: "Hors ligne",
  api_unreachable: "Backend injoignable",
  api_unconfigured: "API non configurée",
  endpoint_unavailable: "Endpoint backend manquant",
  forbidden: "Accès refusé",
  not_found: "Introuvable",
  server: "Erreur serveur",
};

/** Explains an API failure precisely — never hides it behind placeholder data. */
export function ErrorState({
  error,
  onRetry,
  className,
  compact,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}) {
  const code: ApiErrorCode = isApiError(error) ? error.code : "unknown";
  const Icon = ICONS[code] ?? AlertTriangle;
  const message = error instanceof Error ? error.message : "Une erreur inattendue est survenue.";
  const retryable = !["forbidden", "not_found", "endpoint_unavailable", "api_unconfigured"].includes(code);

  return (
    <div
      role="alert"
      className={cn(
        "flex gap-3 rounded-[var(--radius-md)] border border-line bg-warm-white",
        compact ? "p-3" : "p-5",
        className,
      )}
    >
      <Icon className={cn("shrink-0 text-signal", compact ? "mt-0.5 size-4" : "mt-0.5 size-5")} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn("font-semibold text-ink", compact ? "text-sm" : "text-[15px]")}>{TITLES[code] ?? "Erreur"}</p>
        <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{message}</p>
        {code === "endpoint_unavailable" && !compact && (
          <p className="mt-2 text-[12.5px] text-ink-muted">
            L&apos;interface est prête ; elle s&apos;activera dès que le backend exposera cette route. Voir
            <code className="mx-1 font-mono text-[12px] text-prune">frontend/docs/API_CONTRACT.md</code>.
          </p>
        )}
        {onRetry && retryable && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            <RefreshCw className="size-3.5" aria-hidden /> Réessayer
          </Button>
        )}
      </div>
    </div>
  );
}

export function InlineNotice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-info/25 bg-info-bg text-info",
    warning: "border-warning/25 bg-warning-bg text-warning",
    danger: "border-danger/25 bg-danger-bg text-danger",
    success: "border-success/25 bg-success-bg text-success",
  };
  return (
    <div className={cn("rounded-[var(--radius-sm)] border px-3.5 py-2.5 text-[13px] leading-relaxed", tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? "mt-0.5 opacity-90" : undefined}>{children}</div>
    </div>
  );
}
