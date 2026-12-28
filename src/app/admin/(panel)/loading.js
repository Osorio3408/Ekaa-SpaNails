import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="px-5 pt-6" aria-busy="true">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-4 h-14 w-full" />
      <div className="mt-5 space-y-3">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </main>
  );
}
