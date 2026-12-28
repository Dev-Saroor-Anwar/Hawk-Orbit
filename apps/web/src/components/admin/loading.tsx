import { Bone, repeat, Skeleton } from "@/components/skeleton";

import { SecondaryButton } from "./ui";

const card = "rounded-2xl bg-white ring-1 ring-navy-900/10";

/** What went wrong while loading, with a button to try again. */
export function LoadError({ message, onRetry, className = "" }: { message: string; onRetry: () => void; className?: string }) {
  return (
    <div role="alert" className={`flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 ${className}`}>
      {message}
      <SecondaryButton type="button" onClick={onRetry}>
        Try again
      </SecondaryButton>
    </div>
  );
}

/** Cards in one column, each with a title, a line under it and buttons on the right. */
export function RowsSkeleton({ label, rows = 4, picture = false, className = "" }: { label: string; rows?: number; picture?: boolean; className?: string }) {
  return (
    <Skeleton label={label} className={`grid gap-3 ${className}`}>
      {repeat(rows, (row) => (
        <div key={row} className={`flex flex-wrap items-center gap-4 p-4 ${card}`}>
          {picture ? <Bone className="size-16 shrink-0 rounded-xl" /> : null}
          <div className="grid min-w-0 flex-[1_1_220px] gap-2">
            <Bone className="h-5 w-40" />
            <Bone className="h-4 w-24" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-11 w-20 rounded-full" />
            <Bone className="h-11 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

/** Application cards: who and when at the top, their answers, then the buttons. */
export function ApplicationsSkeleton({ label, className = "" }: { label: string; className?: string }) {
  return (
    <Skeleton label={label} className={`grid gap-3 ${className}`}>
      {repeat(3, (row) => (
        <div key={row} className={`p-5 ${card}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="grid gap-2">
              <Bone className="h-6 w-48" />
              <Bone className="h-4 w-64 max-w-full" />
            </div>
            <Bone className="h-4 w-32" />
          </div>
          <Bone className="mt-4 h-20 w-full rounded-xl" />
          <div className="mt-4 flex flex-wrap gap-2">
            <Bone className="h-11 w-32 rounded-full" />
            <Bone className="h-11 w-32 rounded-full" />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

/** A grid of cards with a picture on top. ``grid`` and ``picture`` are the classes the real cards use. */
export function CardsSkeleton({ label, count = 6, grid, picture, className = "" }: { label: string; count?: number; grid: string; picture: string; className?: string }) {
  return (
    <Skeleton label={label} className={`${grid} ${className}`}>
      {repeat(count, (index) => (
        <div key={index} className={`overflow-hidden ${card}`}>
          <Bone className={`rounded-none ${picture}`} />
          <div className="grid gap-2 p-4">
            <Bone className="h-5 w-3/4" />
            <Bone className="h-4 w-1/2" />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

/** A table with a heading row. ``minWidth`` is the class the real table uses. */
export function TableSkeleton({ label, columns, minWidth, rows = 6 }: { label: string; columns: number; minWidth: string; rows?: number }) {
  return (
    <Skeleton label={label} className={`overflow-hidden ${card}`}>
      <div className={minWidth}>
        {repeat(rows + 1, (row) => (
          <div key={row} className={`flex gap-8 px-4 ${row === 0 ? "border-b border-navy-900/10 py-4" : "border-b border-navy-900/5 py-5 last:border-0"}`}>
            {repeat(columns, (column) => (
              <Bone key={column} className={`flex-1 ${row === 0 ? "h-3" : "h-5"}`} />
            ))}
          </div>
        ))}
      </div>
    </Skeleton>
  );
}

function FieldBones({ tall = false }: { tall?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <Bone className="h-5 w-28" />
      <Bone className={tall ? "h-24 w-full" : "h-11 w-full"} />
    </div>
  );
}

/** An edit page: the link back, the title, then a card of fields. */
export function FormSkeleton({ label, width, layout = "form" }: { label: string; width: string; layout?: "form" | "photo" | "album" }) {
  const fields = (
    <div className={`grid content-start gap-6 p-6 sm:p-8 ${card}`}>
      <FieldBones />
      <FieldBones tall />
      <div className="grid gap-6 sm:grid-cols-2">
        {repeat(4, (index) => (
          <FieldBones key={index} />
        ))}
      </div>
    </div>
  );
  return (
    <Skeleton label={label} className={`mx-auto grid gap-8 ${width}`}>
      <div>
        <Bone className="h-5 w-20" />
        <Bone className="mt-3 h-9 w-64 max-w-full" />
      </div>
      {layout === "photo" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Bone className="aspect-[4/3] w-full rounded-2xl" />
          {fields}
        </div>
      ) : (
        fields
      )}
      {layout === "album" ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {repeat(4, (index) => (
            <Bone key={index} className="aspect-[4/3] rounded-2xl" />
          ))}
        </div>
      ) : (
        <Bone className="h-11 w-36 rounded-full" />
      )}
    </Skeleton>
  );
}

/** The numbers at the top of a page. */
export function StatsSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="flex flex-wrap gap-4">
      {repeat(3, (index) => (
        <div key={index} className={`grid min-w-44 gap-1 p-5 ${card}`}>
          <Bone className="h-5 w-20" />
          <Bone className="h-9 w-28" />
        </div>
      ))}
    </Skeleton>
  );
}

/** The Visits page under its heading: four numbers, the chart and the most viewed pages. */
export function VisitsSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="mt-6 grid gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {repeat(4, (index) => (
          <div key={index} className={`grid gap-1 p-5 shadow-card ${card}`}>
            <Bone className="h-5 w-24" />
            <Bone className="h-10 w-20" />
            <Bone className="h-4 w-32" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className={`p-5 shadow-card ${card}`}>
          <Bone className="h-7 w-36" />
          <Bone className="mt-5 h-44 w-full" />
          <Bone className="mt-2 h-4 w-full" />
        </div>
        <div className={`p-5 shadow-card ${card}`}>
          <Bone className="h-7 w-44" />
          <div className="mt-4 grid gap-3">
            {repeat(5, (index) => (
              <Bone key={index} className="h-7 w-full" />
            ))}
          </div>
        </div>
      </div>
    </Skeleton>
  );
}

/** The first page: what needs attention, the numbers and two short lists. */
export function OverviewSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="grid gap-8">
      <Bone className="h-32 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {repeat(4, (index) => (
          <div key={index} className={`grid gap-2 p-5 ${card}`}>
            <Bone className="h-5 w-24" />
            <Bone className="h-9 w-20" />
            <Bone className="h-4 w-36" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Bone className="h-72 w-full rounded-2xl" />
        <Bone className="h-72 w-full rounded-2xl" />
      </div>
    </Skeleton>
  );
}

/** The whole admin panel, before it is known who is signed in. */
export function ShellSkeleton() {
  return (
    <div className="flex flex-1 flex-wrap max-[815px]:content-start">
      <div className="w-full border-b border-navy-900/10 bg-white md:w-64 md:border-r md:border-b-0">
        <Skeleton label="Loading the admin panel…" className="p-5">
          <div className="flex items-center justify-between">
            <Bone className="h-9 w-20" />
            <Bone className="h-11 w-24 rounded-full md:hidden" />
          </div>
          <div className="mt-10 grid gap-4 max-md:hidden">
            {repeat(11, (index) => (
              <Bone key={index} className="h-7 w-full" />
            ))}
          </div>
        </Skeleton>
      </div>
      <main className="min-w-0 flex-[999_1_560px] p-5 sm:p-8 lg:p-10">
        <div aria-hidden="true" className="mx-auto grid max-w-5xl gap-3">
          <Bone className="h-9 w-56" />
          <Bone className="h-5 w-96 max-w-full" />
          <Bone className="mt-5 h-64 w-full rounded-2xl" />
        </div>
      </main>
    </div>
  );
}
