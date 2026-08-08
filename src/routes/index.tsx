import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Wallpaper } from "@/components/wallpaper/Wallpaper";
import { SpotlightSearch } from "@/components/search/SpotlightSearch";
import { SettingsSheet } from "@/components/shell/SettingsSheet";
import { hydrateSettings, useSettings } from "@/state/settings";
import { widgetsForSlot } from "@/widgets/registry";

const title = "AP3X Workspace — a calm browser homepage";
const description =
  "A local-first new-tab homepage: clock, calendar, favourite sites, spotlight search and a pluggable signal feed on a liquid-glass surface.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: Index,
});

const RAIL =
  "relative flex h-full min-h-0 flex-col overflow-hidden rounded-[2.5rem] border border-glass-border bg-glass shadow-[0_8px_32px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.08)] backdrop-blur-3xl";

function Index() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { widgets } = useSettings();

  useEffect(() => {
    hydrateSettings();
  }, []);

  const ctx = { openSettings: () => setSettingsOpen(true) };
  const left = widgetsForSlot("left", widgets);
  const right = widgetsForSlot("right", widgets);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 font-sans text-foreground lg:p-8">
      <Wallpaper />

      <main className="relative z-10 grid h-[92vh] w-full max-w-[1440px] grid-cols-1 gap-6 lg:h-[85vh] lg:grid-cols-12 lg:gap-8">
        <h1 className="sr-only">AP3X Workspace</h1>

        {left.length > 0 && (
          <aside className="h-full min-h-0 lg:col-span-3">
            <div className={RAIL}>
              {left.map((w, i) => (
                <div key={w.id} className={w.fill ? "flex min-h-0 flex-1 flex-col" : ""}>
                  {i > 0 && (
                    <div className="px-8 pb-6">
                      <div className="h-px w-full bg-gradient-to-r from-transparent via-foreground/15 to-transparent" />
                    </div>
                  )}
                  {w.render(ctx)}
                </div>
              ))}
            </div>
          </aside>
        )}

        <section className="flex flex-col items-center justify-between py-12 lg:col-span-6">
          <button
            onClick={ctx.openSettings}
            aria-label="Open settings"
            className="grid size-12 place-items-center rounded-full border border-glass-border opacity-30 shadow-xl backdrop-blur-3xl transition-opacity hover:opacity-80"
          >
            <span className="size-2 rounded-full bg-foreground" />
          </button>

          <SpotlightSearch />

          <nav className="flex items-center gap-10 text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">
            <a href="https://github.com" className="transition-colors hover:text-accent">
              Workspace
            </a>
            <span className="size-1 rounded-full bg-foreground/20" />
            <a href="https://news.ycombinator.com" className="transition-colors hover:text-accent">
              Laboratory
            </a>
            <span className="size-1 rounded-full bg-foreground/20" />
            <button onClick={ctx.openSettings} className="transition-colors hover:text-accent">
              Kernel
            </button>
          </nav>
        </section>

        {right.length > 0 && (
          <aside className="hidden h-full min-h-0 lg:col-span-3 lg:block">
            <div className={RAIL}>
              {right.map((w) => (
                <div key={w.id} className="flex min-h-0 flex-1 flex-col">
                  {w.render(ctx)}
                </div>
              ))}
            </div>
          </aside>
        )}
      </main>

      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
