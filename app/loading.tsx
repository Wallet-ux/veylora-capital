import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <main className="wrap blockSpace stack" aria-label="Loading" aria-busy>
      <Skeleton className="h-14 w-1/2" />
      <Skeleton className="h-80" />
      <Skeleton className="h-28" />
    </main>
  );
}
