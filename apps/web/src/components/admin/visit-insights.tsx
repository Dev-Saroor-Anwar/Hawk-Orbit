"use client";

import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { VisitInsights } from "@/lib/api";

import { SecondaryButton } from "./ui";

const periods = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
];

const number = new Intl.NumberFormat("en-IN");

function count(value: number, one: string, many: string) {
  return `${number.format(value)} ${value === 1 ? one : many}`;
}

function dayLabel(value: string, long = false) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(long ? { weekday: "short" } : {}),
    timeZone: "UTC",
  });
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-navy-900/10">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="mt-1 font-display text-4xl font-extrabold text-navy-900 tabular-nums">{number.format(value)}</dd>
      <p className="mt-1 text-xs text-ink-muted">{hint}</p>
    </div>
  );
}

/** A bar for each day. Hover or focus a bar to read its numbers; a table lists them for screen readers. */
function DailyChart({ daily }: { daily: VisitInsights["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.views));
  const labelEvery = daily.length > 31 ? 14 : daily.length > 7 ? 5 : 1;

  return (
    <figure className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-navy-900/10">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg font-extrabold text-navy-900">Views per day</span>
        <span className="text-sm text-ink-muted">Busiest day: {count(max, "view", "views")}</span>
      </figcaption>
      <div aria-hidden="true" className="mt-5 flex h-44 items-end gap-[3px]">
        {daily.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t bg-sky-500/80 transition-colors group-hover:bg-navy-900"
              style={{ height: `${d.views ? Math.max(3, (d.views / max) * 100) : 1}%` }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg bg-navy-950 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg group-hover:block">
              <strong className="block">{dayLabel(d.day, true)}</strong>
              {count(d.views, "view", "views")} · {count(d.visitors, "visitor", "visitors")}
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-[3px] text-[11px] text-ink-muted">
        {daily.map((d, i) => (
          <span key={d.day} className="flex-1 overflow-visible text-center whitespace-nowrap">
            {i % labelEvery === 0 || i === daily.length - 1 ? dayLabel(d.day) : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Views and visitors per day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Views</th>
            <th scope="col">Visitors</th>
          </tr>
        </thead>
        <tbody>
          {daily.map((d) => (
            <tr key={d.day}>
              <th scope="row">{dayLabel(d.day, true)}</th>
              <td>{d.views}</td>
              <td>{d.visitors}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

function TopPages({ pages }: { pages: VisitInsights["top_pages"] }) {
  const max = Math.max(1, ...pages.map((p) => p.views));
  return (
    <section className="rounded-2xl bg-white p-5 shadow-card ring-1 ring-navy-900/10">
      <h2 className="font-display text-lg font-extrabold text-navy-900">Most viewed pages</h2>
      {pages.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No views in this period yet.</p>
      ) : (
        <ol className="mt-4 grid gap-3">
          {pages.map((page) => (
            <li key={page.path} className="grid gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <a href={page.path} target="_blank" rel="noreferrer" className="truncate font-medium text-navy-900 hover:underline">
                  {page.path === "/" ? "Home (/)" : page.path}
                </a>
                <span className="shrink-0 text-ink-muted tabular-nums">{number.format(page.views)}</span>
              </div>
              <div className="h-1.5 rounded-full bg-sky-100">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${(page.views / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function VisitInsightsView() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<VisitInsights | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    (period: number) =>
      adminApi
        .visitInsights(period)
        .then(setData)
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load visits.")),
    [],
  );

  useEffect(() => {
    load(days);
  }, [load, days]);

  function choose(period: number) {
    setError(null);
    setData(null);
    setDays(period);
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-navy-900">Visits</h1>
          <p className="mt-1 text-ink-muted">
            How many times the website&apos;s pages were opened. Every load counts, refreshes included.
          </p>
        </div>
        <div role="group" aria-label="Period" className="flex gap-1 rounded-full bg-white p-1 shadow-card ring-1 ring-navy-900/10">
          {periods.map((period) => (
            <button
              key={period.days}
              type="button"
              aria-pressed={days === period.days}
              onClick={() => choose(period.days)}
              className="min-h-10 rounded-full px-4 text-sm font-medium text-ink-muted transition hover:text-navy-900 active:scale-95 aria-pressed:bg-navy-900 aria-pressed:text-white"
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
          <SecondaryButton type="button" onClick={() => choose(days)}>
            Try again
          </SecondaryButton>
        </div>
      ) : null}

      {data === null && !error ? (
        <p className="mt-8 text-ink-muted" aria-busy="true">
          Loading visits…
        </p>
      ) : null}

      {data ? (
        <div className="mt-6 grid gap-5">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Page views" value={data.total_views} hint={`Last ${data.days} days`} />
            <Stat label="Visitors" value={data.total_visitors} hint="Each person counted once a day" />
            <Stat label="Views today" value={data.views_today} hint={`${count(data.visitors_today, "visitor", "visitors")} today`} />
            <Stat label="All-time views" value={data.all_time_views} hint="Since counting began" />
          </dl>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
            <DailyChart daily={data.daily} />
            <TopPages pages={data.top_pages} />
          </div>
          <p className="text-xs text-ink-muted">
            Days are counted in UTC. Visitors are told apart without cookies, so someone using two devices counts twice.
            Search engine bots are not counted.
          </p>
        </div>
      ) : null}
    </div>
  );
}
