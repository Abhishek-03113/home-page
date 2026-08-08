import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Wallpaper } from "@/components/wallpaper/Wallpaper";
import { SpotlightSearch } from "@/components/search/SpotlightSearch";
import { SettingsSheet } from "@/components/shell/SettingsSheet";
import { hydrateSettings, useSettings, defaultAvatarPath } from "@/state/settings";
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
  const { widgets, profileAvatarUrl, profileName } = useSettings();

  useEffect(() => {
    hydrateSettings();
  }, []);

  const ctx = { openSettings: () => setSettingsOpen(true) };
  const left = widgetsForSlot("left", widgets);
  const right = widgetsForSlot("right", widgets);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 font-sans text-foreground lg:p-6">
      <Wallpaper />

      <main className="relative z-10 grid h-[92vh] w-full grid-cols-1 gap-6 lg:h-[calc(100vh-3rem)] lg:grid-cols-12 lg:gap-8">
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

        <section className="relative flex flex-col items-center lg:col-span-6">
          <button
            onClick={ctx.openSettings}
            aria-label="Open settings"
            className="absolute top-8 grid size-11 place-items-center rounded-full border border-glass-border opacity-80 shadow-xl backdrop-blur-3xl transition-opacity hover:opacity-100"
          >
            <img
              src={profileAvatarUrl ?? defaultAvatarPath}
              alt={profileName}
              className="size-9 rounded-full object-cover"
            />
          </button>

          <div className="flex w-full flex-1 flex-col items-center justify-start px-4 pt-[14vh] sm:pt-[16vh] lg:pt-[18vh]">
            <SpotlightSearch />
          </div>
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
