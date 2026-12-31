"use client";

import { PageHeader } from "@/components/ui/page-header";
import { ErrorState } from "@/components/ui/states";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="max-w-xl">
      <PageHeader title="Cet écran n'a pas pu s'afficher" />
      <ErrorState error={error} onRetry={reset} />
    </div>
  );
}
