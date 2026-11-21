import { MOOD_LABELS } from "@/lib/checkins/slots";

export type DayMood = { label: string; avg: number | null };

/** Simple weekly mood bars. Text values are included for screen readers (not colour-only). */
export function MoodWeek({ days }: { days: DayMood[] }) {
  return (
    <figure>
      <figcaption className="sr-only">Average mood for each of the last 7 days, from 1 (rough) to 5 (great)</figcaption>
      <ol className="flex h-40 items-end justify-between gap-2">
        {days.map((d) => (
          <li key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1"
              aria-label={d.avg ? `${d.label}: ${d.avg.toFixed(1)} of 5, ${MOOD_LABELS[Math.round(d.avg) - 1]}` : `${d.label}: no check-in`}>
            <span className="text-xs text-muted">{d.avg ? d.avg.toFixed(1) : ""}</span>
            <div
              className={`w-full rounded-xl ${d.avg ? "bg-primary" : "bg-surface-2"}`}
              style={{ height: d.avg ? `${(d.avg / 5) * 100}%` : "8%" }}
            />
            <span className="text-xs font-semibold text-muted">{d.label}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
