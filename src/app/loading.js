import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main aria-busy="true">
      <Skeleton className="h-[70vh] w-full rounded-none" />
      <div className="mx-auto max-w-md space-y-3 px-5 pt-10">
        <Skeleton className="mx-auto h-8 w-40" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    </main>
  );
}
