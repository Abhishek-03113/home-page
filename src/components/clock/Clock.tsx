import { useEffect, useState } from "react";

export function Clock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const time = now
    ? now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })
    : "--:--";
  const date = now
    ? now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
    : "\u00a0";
  const zone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, " ") : "\u00a0";

  return (
    <div className="p-8 pb-10">
      <div className="mb-2 text-6xl font-light tracking-tighter text-foreground/90 tabular-nums">
        {time}
      </div>
      <div className="flex flex-col items-start">
        <a
          href="https://calendar.google.com"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-muted-foreground transition-colors hover:text-accent"
        >
          {date}
        </a>
        <span className="mt-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
          {zone}
        </span>
      </div>
    </div>
  );
}