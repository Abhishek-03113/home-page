import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function startOffset(year: number, month: number) {
  // Monday-first offset
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

export function MiniCalendar() {
  const [today, setToday] = useState<Date | null>(null);
  const [cursor, setCursor] = useState<{ year: number; month: number } | null>(null);

  useEffect(() => {
    const d = new Date();
    setToday(d);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
  }, []);

  const cells = useMemo(() => {
    if (!cursor) return [];
    const days = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const pad = startOffset(cursor.year, cursor.month);
    return [...Array(pad).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)] as (
      | number
      | null
    )[];
  }, [cursor]);

  const label = cursor
    ? new Date(cursor.year, cursor.month, 1).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      })
    : "\u00a0";

  const shift = (delta: number) =>
    setCursor((c) => (c ? { ...new Date(c.year, c.month + delta, 1) } && {
      year: new Date(c.year, c.month + delta, 1).getFullYear(),
      month: new Date(c.year, c.month + delta, 1).getMonth(),
    } : c));

  return (
    <div className="px-8 pb-8">
      <div className="mb-5 flex items-center justify-between">
        <a
          href="https://calendar.google.com"
          className="group inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:text-foreground"
        >
          {label}
          <ExternalLink className="size-3 opacity-0 transition-opacity group-hover:opacity-60" />
        </a>
        <div className="flex gap-1">
          <button
            aria-label="Previous month"
            onClick={() => shift(-1)}
            className="grid size-6 place-items-center rounded-full border border-glass-border bg-glass text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="size-3" />
          </button>
          <button
            aria-label="Next month"
            onClick={() => shift(1)}
            className="grid size-6 place-items-center rounded-full border border-glass-border bg-glass text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className="size-3" />
          </button>
        </div>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground/60">
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {cells.map((day, i) => {
          const isToday =
            !!day &&
            !!today &&
            !!cursor &&
            day === today.getDate() &&
            cursor.month === today.getMonth() &&
            cursor.year === today.getFullYear();
          return (
            <span
              key={i}
              className={
                isToday
                  ? "rounded-lg border border-accent/30 bg-accent/15 py-1 text-xs font-semibold text-accent"
                  : "py-1 text-xs text-foreground/70"
              }
            >
              {day ?? ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}