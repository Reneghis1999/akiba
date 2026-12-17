import type { Metadata } from "next";
import { Suspense } from "react";

import { SkeletonRows } from "@/components/ui/skeleton";
import { NewOperation } from "./new-operation";

export const metadata: Metadata = { title: "Nouvelle opération" };

export default function NewTransactionPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <NewOperation />
    </Suspense>
  );
}
