import type { Metadata } from "next";
import { Suspense } from "react";

import { SkeletonRows } from "@/components/ui/skeleton";
import { WalletsView } from "./wallets-view";

export const metadata: Metadata = { title: "Wallets" };

export default function WalletsPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={8} />}>
      <WalletsView />
    </Suspense>
  );
}
