import type { Metadata } from "next";
import { Suspense } from "react";

import { SkeletonRows } from "@/components/ui/skeleton";
import { ExpressView } from "@/components/express/express-view";

export const metadata: Metadata = { title: "AKIBA Express" };

export default function ExpressPage() {
  return (
    <Suspense fallback={<SkeletonRows rows={6} />}>
      <ExpressView />
    </Suspense>
  );
}
