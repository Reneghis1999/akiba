import type { Metadata } from "next";
import { Suspense } from "react";

import { SkeletonRows } from "@/components/ui/skeleton";
import { DocumentsView } from "./documents-view";

export const metadata: Metadata = { title: "Documents" };

export default function DocumentsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <DocumentsView />
    </Suspense>
  );
}
