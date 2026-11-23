import { Skeleton } from "@/components/ui/misc";

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-[1264px] space-y-6 px-4 py-12 sm:px-6 lg:px-8" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-40 w-full max-w-3xl" />
    </div>
  );
}
