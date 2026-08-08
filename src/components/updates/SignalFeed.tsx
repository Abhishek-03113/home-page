import { useEffect, useState } from "react";
import { mockFeedProvider } from "@/providers/feeds/mock";
import type { FeedItem } from "@/providers/feeds/types";
import { ProfileBadge } from "@/components/shell/ProfileBadge";

export function SignalFeed() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    mockFeedProvider
      .fetch()
      .then((r) => alive && setItems(r))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="flex h-full flex-col p-8">
      <div className="mb-10 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
          <h3 className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {mockFeedProvider.name}
          </h3>
        </div>
        <ProfileBadge />
      </div>

      <div className="ap3x-scroll min-h-0 flex-1 space-y-10 overflow-y-auto pr-2">
        {failed && (
          <p className="text-xs text-muted-foreground">Feed unavailable. Showing nothing for now.</p>
        )}
        {items.map((item) => (
          <a
            key={item.id}
            href={item.url ?? "#"}
            className={`group block ${item.muted ? "opacity-60" : ""}`}
          >
            <p className="mb-3 font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70">
              {item.timeAgo} · {item.source}
            </p>
            <h4 className="text-sm font-medium leading-relaxed text-foreground/80 transition-colors group-hover:text-accent">
              {item.title}
            </h4>
            {(item.points || item.comments) && (
              <div className="mt-4 flex gap-4 text-[9px] font-bold uppercase tracking-tighter text-muted-foreground">
                {item.points ? <span>+{item.points}</span> : null}
                {item.comments ? <span>Disc: {item.comments}</span> : null}
              </div>
            )}
          </a>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between pt-8">
        <div className="relative h-px w-24 overflow-hidden bg-foreground/10">
          <div className="absolute inset-y-0 w-1/3 animate-[ap3x-scroll-hint_3s_infinite] bg-accent/40" />
        </div>
        <span className="text-[8px] uppercase tracking-widest text-muted-foreground/70">
          End of stream
        </span>
      </div>
    </div>
  );
}