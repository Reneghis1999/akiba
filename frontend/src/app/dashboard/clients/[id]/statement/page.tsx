import type { Metadata } from "next";
import { Suspense } from "react";

import { StatementView } from "@/components/documents/statement-view";
import { SkeletonRows } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Relevé de compte" };

export default async function StatementPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <StatementView clientId={id} />
    </Suspense>
  );
}
