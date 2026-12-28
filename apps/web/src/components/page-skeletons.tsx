import { Container } from "./container";
import { SectionDivider } from "./section-divider";
import { Bone, repeat, Skeleton } from "./skeleton";

/** The band at the top of a course or album page. */
function TopBand({ picture = false }: { picture?: boolean }) {
  return (
    <>
      <div className="bg-sky-50">
        <Container className="grid gap-10 py-12 sm:pb-10 lg:grid-cols-[1fr_22rem] lg:items-center">
          <div>
            <Bone className="h-5 w-28" />
            <Bone className="mt-5 h-5 w-24" />
            <Bone className="mt-2 h-12 w-full max-w-xl sm:h-14" />
            <Bone className="mt-5 h-7 w-full max-w-2xl" />
            {picture ? (
              <div className="mt-8 flex flex-wrap gap-x-8 gap-y-4">
                {repeat(4, (index) => (
                  <Bone key={index} className="h-11 w-20" />
                ))}
              </div>
            ) : null}
          </div>
          {picture ? <Bone className="hidden aspect-[16/9] w-full rounded-2xl lg:block" /> : null}
        </Container>
      </div>
      <SectionDivider from="bg-sky-50" to="text-paper" shape="arc" />
    </>
  );
}

export function CoursePageSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label}>
      <TopBand picture />
      <Container className="grid gap-10 pt-6 pb-12 sm:pt-8 sm:pb-16 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="order-2 lg:order-1">
          <Bone className="h-9 w-56" />
          <Bone className="mt-4 h-24 w-full max-w-3xl" />
          <Bone className="mt-12 h-9 w-56" />
          <div className="mt-6 grid gap-3">
            {repeat(4, (index) => (
              <Bone key={index} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        </div>
        <div className="order-1 grid gap-4 rounded-3xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 lg:order-2">
          <Bone className="h-9 w-28" />
          <Bone className="h-11 w-full rounded-full" />
          <Bone className="h-10 w-full" />
        </div>
      </Container>
    </Skeleton>
  );
}

export function AlbumPageSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label}>
      <TopBand />
      <Container className="py-12 sm:py-16">
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">
          {repeat(6, (index) => (
            <Bone key={index} className={`mb-5 w-full break-inside-avoid rounded-2xl ${index % 2 ? "aspect-[4/3]" : "aspect-[3/2]"}`} />
          ))}
        </div>
      </Container>
    </Skeleton>
  );
}

export function CertificateSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="grid gap-8">
      <Bone className="mx-auto h-9 w-56 rounded-full" />
      <Bone className="mx-auto aspect-[3/4] w-full max-w-[1123px] rounded-2xl md:aspect-[297/210]" />
      <Bone className="mx-auto h-11 w-64 max-w-full rounded-full" />
    </Skeleton>
  );
}

export function PlayerSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Bone className="h-5 w-28" />
          <Bone className="mt-2 h-9 w-full max-w-md sm:h-10" />
        </div>
        <div className="w-full max-w-xs">
          <Bone className="h-5 w-40" />
          <Bone className="mt-2 h-2.5 w-full rounded-full" />
        </div>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="grid gap-5">
          <Bone className="aspect-video w-full rounded-2xl" />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Bone className="h-5 w-24" />
              <Bone className="mt-1 h-8 w-56" />
            </div>
            <Bone className="h-11 w-40 rounded-full" />
          </div>
        </div>
        <div className="grid gap-2">
          {repeat(5, (index) => (
            <Bone key={index} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </Skeleton>
  );
}

/** The cards under "My courses". */
export function MyCoursesSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="mt-5 grid gap-4 md:grid-cols-2">
      {repeat(2, (index) => (
        <div key={index} className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
          <Bone className="hidden aspect-[16/9] w-36 shrink-0 self-start rounded-xl sm:block" />
          <div className="grid min-w-0 flex-1 content-start gap-2">
            <Bone className="h-6 w-3/4" />
            <Bone className="h-2 w-full rounded-full" />
            <Bone className="h-5 w-32" />
            <Bone className="h-11 w-24" />
          </div>
        </div>
      ))}
    </Skeleton>
  );
}

export function AccountSkeleton({ label }: { label: string }) {
  return (
    <div className="grid gap-12">
      <div aria-hidden="true" className="flex flex-wrap items-end justify-between gap-4">
        <Bone className="h-10 w-64" />
        <Bone className="h-11 w-48" />
      </div>
      <div>
        <Bone className="h-8 w-40" />
        <MyCoursesSkeleton label={label} />
      </div>
    </div>
  );
}

/** The page for a student's own details: a heading, then a card for each form. */
export function ProfileSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="mx-auto grid max-w-2xl gap-6">
      <div>
        <Bone className="mt-3 h-5 w-24" />
        <Bone className="mt-5 h-10 w-56" />
        <Bone className="mt-2 h-6 w-80 max-w-full" />
      </div>
      <Bone className="h-72 w-full rounded-3xl" />
      <Bone className="h-96 w-full rounded-3xl" />
    </Skeleton>
  );
}

export function ReceiptSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="grid gap-6">
      <Bone className="h-5 w-32" />
      <div className="mx-auto w-full max-w-2xl rounded-2xl bg-white p-6 shadow-panel ring-1 ring-navy-900/10 sm:p-10">
        <div className="flex items-start justify-between gap-4 border-b border-navy-900/10 pb-6">
          <Bone className="h-12 w-24" />
          <Bone className="h-12 w-36" />
        </div>
        <div className="divide-y divide-navy-900/10">
          {repeat(7, (index) => (
            <div key={index} className="grid gap-1 py-3 sm:grid-cols-[12rem_1fr]">
              <Bone className="h-6 w-24" />
              <Bone className="h-6 w-48 max-w-full" />
            </div>
          ))}
        </div>
        <Bone className="mt-2 h-17 w-full rounded-xl" />
      </div>
      <Bone className="mx-auto h-11 w-32 rounded-full" />
    </Skeleton>
  );
}
