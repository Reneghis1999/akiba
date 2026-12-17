import type { Metadata } from "next";
import { Suspense } from "react";

import { SkeletonRows } from "@/components/ui/skeleton";
import { ClientsView } from "./clients-view";

export const metadata: Metadata = { title: "Clients" };

export default function ClientsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <ClientsView />
    </Suspense>
  );
}
