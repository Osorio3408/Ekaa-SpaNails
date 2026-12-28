import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="mx-auto max-w-md px-5 pt-8" aria-busy="true">
      <Skeleton className="h-44 w-full" />
      <Skeleton className="mt-5 h-12 w-full" />
      <Skeleton className="mt-3 h-11 w-full" />
    </main>
  );
}
