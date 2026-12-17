"use client";

import { ErrorState } from "@/components/ui/states";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-xl">
      <h1 className="mb-4 text-2xl font-semibold text-ink">Cet écran a rencontré un problème</h1>
      <ErrorState error={error} onRetry={reset} />
    </div>
  );
}
