import { Skeleton } from "@/components/ui/skeleton";

/** Shown at once on a click, while the server prepares the screen. */
export default function DashboardLoading() {
  return (
    <div role="status" aria-label="Chargement de l'écran">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-8 h-32 w-full" />
    </div>
  );
}
