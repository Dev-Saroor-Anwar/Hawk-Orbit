import Image from "next/image";
import { encode } from "uqr";

import type { contentFor } from "@/content";
import type { Certificate } from "@/lib/api";

type Labels = ReturnType<typeof contentFor>["courseText"]["certificate"];

/** The class for the first limit the text fits in, so long names and titles get smaller letters. */
function sizeFor(text: string, sizes: [limit: number, className: string][]) {
  const length = [...text].length;
  return (sizes.find(([limit]) => length <= limit) ?? sizes[sizes.length - 1])[1];
}

const nameSize = (name: string) =>
  sizeFor(name, [
    [12, "text-[2.5em] @3xl:text-[5em]"],
    [16, "text-[2.25em] @3xl:text-[4.25em]"],
    [24, "text-[2em] @3xl:text-[3.4em]"],
    [44, "text-[1.75em] @3xl:text-[2.75em]"],
    [Infinity, "text-[1.5em] @3xl:text-[2.1em]"],
  ]);

const courseSize = (title: string) =>
  sizeFor(title, [
    [30, "text-[1.5em] @3xl:text-[1.95em]"],
    [70, "text-[1.3em] @3xl:text-[1.6em]"],
    [Infinity, "text-[1.15em] @3xl:text-[1.3em]"],
  ]);

/** Text written for the certificate is up to 200 characters; a summary used instead can be 300. */
const outcomeSize = (text: string) =>
  sizeFor(text, [
    [200, "@3xl:text-[0.95em]"],
    [Infinity, "@3xl:text-[0.85em]"],
  ]);

/** A QR code as one SVG path, so it stays sharp in print. */
function QrCode({ value, label }: { value: string; label: string }) {
  const { data, size } = encode(value, { border: 0, ecc: "M" });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="block size-full fill-navy-950">
      <path d={path} />
    </svg>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-ink-muted">{label}</p>
      <p className="font-semibold whitespace-nowrap text-ink">{value}</p>
    </div>
  );
}

/**
 * The certificate itself. From 48rem wide, and always in print, it is a landscape A4 sheet where every
 * size is in em and follows the sheet's width (1em is 16px on a 1123px page). Narrower than that,
 * a small A4 page would be unreadable, so the same parts stack in one column.
 */
export function CertificateSheet({
  certificate,
  issued,
  url,
  labels: t,
  siteName,
}: {
  certificate: Certificate;
  issued: string;
  /** The full public address of this certificate. */
  url: string;
  labels: Labels;
  siteName: string;
}) {
  const [host, ...rest] = url.replace(/^https?:\/\//, "").split("/");

  return (
    <article
      aria-label={t.heading}
      className="certificate @container relative mx-auto w-full max-w-4xl overflow-hidden rounded-sm bg-white shadow-panel ring-1 ring-navy-900/10 print:max-w-none print:rounded-none print:shadow-none print:ring-0"
    >
      <div className="relative leading-[1.4] text-ink @3xl:aspect-[1.4143/1] @3xl:text-[1.4248cqw]">
        <svg aria-hidden="true" viewBox="0 0 1123 794" fill="none" className="absolute inset-0 hidden size-full @3xl:block">
          <circle cx="1190" cy="397" r="510" stroke="#d3e0f2" strokeWidth="1.5" />
          <circle cx="1190" cy="397" r="462" stroke="#a9c3e6" strokeWidth="1.5" />
          <circle cx="1190" cy="397" r="424" className="stroke-sky-500" strokeWidth="2" />
          <circle cx="1190" cy="397" r="386" className="fill-navy-900" />
        </svg>

        <div className="flex flex-col gap-10 px-6 pt-8 @3xl:absolute @3xl:inset-y-[4em] @3xl:left-[4.5em] @3xl:w-[37.5em] @3xl:justify-between @3xl:gap-0 @3xl:p-0">
          <Image src="/brand/hawk-orbit-logo.png" alt={siteName} width={640} height={312} className="h-14 w-auto self-start @3xl:h-[5em]" priority />

          <div className="[overflow-wrap:anywhere]">
            <h1 className="font-display text-[1.5em] leading-tight font-bold text-sky-600 @3xl:text-[1.9em]">{t.heading}</h1>
            <p className="mt-[1.5em] text-ink-muted @3xl:text-[1.125em]">{t.certifies}</p>
            <p className={`mt-[0.1em] font-display leading-[1.15] font-extrabold tracking-[-0.015em] text-balance text-navy-900 ${nameSize(certificate.student_name)}`}>
              {certificate.student_name}
            </p>
            <p className="mt-[1.2em] text-ink-muted @3xl:text-[1.125em]">{t.completed}</p>
            <p className={`mt-[0.2em] font-display leading-tight font-bold text-balance ${courseSize(certificate.course_title)}`}>{certificate.course_title}</p>
            {certificate.course_outcome ? (
              <p className={`mt-[0.7em] text-pretty text-ink-muted ${outcomeSize(certificate.course_outcome)}`}>{certificate.course_outcome}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-end gap-x-8 gap-y-6 text-sm @3xl:flex-nowrap @3xl:gap-[2.25em] @3xl:text-[1em]">
            {/* Room for a signature above the line. */}
            <div className="w-full border-t-[1.5px] border-navy-900 pt-[0.5em] @3xl:mt-[3em] @3xl:w-[13em]">
              <p className="font-semibold text-navy-900">{t.signedFor}</p>
            </div>
            <Fact label={t.issuedOn} value={issued} />
            <Fact label={t.code} value={certificate.code} />
          </div>
        </div>

        <div className="relative mt-10 bg-navy-900 px-6 py-8 text-white @3xl:static @3xl:m-0 @3xl:bg-transparent @3xl:p-0">
          <div className="flex items-center gap-5 @3xl:absolute @3xl:inset-y-0 @3xl:left-[54.8em] @3xl:w-[11.9em] @3xl:flex-col @3xl:items-start @3xl:justify-center @3xl:gap-0">
            <div className="size-28 shrink-0 rounded-md bg-white p-2.5 @3xl:size-[10em] @3xl:rounded-[0.375em] @3xl:p-[0.75em]">
              <QrCode value={url} label={`${t.code}: ${certificate.code}`} />
            </div>
            <div className="min-w-0 text-sm [overflow-wrap:anywhere] @3xl:mt-[1.1em] @3xl:text-[0.875em]">
              <p>{t.verify}</p>
              <p className="mt-[0.3em] font-semibold">
                {host}
                {rest.map((part) => (
                  <span key={part}>
                    /<wbr />
                    <span className="inline-block">{part}</span>
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
