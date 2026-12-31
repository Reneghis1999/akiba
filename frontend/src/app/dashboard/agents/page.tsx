import type { Metadata } from "next";
import { Suspense } from "react";

import { RoleGate } from "@/components/layout/role-gate";
import { SkeletonRows } from "@/components/ui/skeleton";
import { AgentsView } from "./agents-view";

export const metadata: Metadata = { title: "Agents" };

export default function AgentsPage() {
  return (
    <RoleGate roles={["ADMIN"]}>
      <Suspense fallback={<SkeletonRows rows={8} />}>
        <AgentsView />
      </Suspense>
    </RoleGate>
  );
}
