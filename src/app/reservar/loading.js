import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="mx-auto max-w-md px-5 pt-6" aria-busy="true">
      <Skeleton className="h-6 w-full" />
      <Skeleton className="mt-6 h-8 w-56" />
      <div className="mt-4 space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </main>
  );
}
