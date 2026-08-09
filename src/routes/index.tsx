import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Search } from "lucide-react";
import { Wallpaper } from "@/components/wallpaper/Wallpaper";
import { SpotlightSearch } from "@/components/search/SpotlightSearch";
import { SettingsSheet } from "@/components/shell/SettingsSheet";
import { PanelRail, PanelRestore } from "@/components/shell/PanelRail";
import { migrateClientPersistence } from "@/lib/client-migration";
import { hasApi } from "@/lib/api";
import {
  hydrateSettings,
  useSettings,
  defaultAvatarPath,
  updateSettings,
  getSettings,
} from "@/state/settings";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { favoritesQueryKey } from "@/queries/favorites";
import { calendarStatusQueryKey } from "@/queries/calendar";
import { signalsQueryKey } from "@/queries/signals";
import { syncActiveWallpaperFromServer } from "@/queries/wallpapers";
import { clampPanelWidth } from "@/hooks/use-resizable-panel";
import { widgetsForSlot } from "@/widgets/registry";
import { useIsMobile } from "@/hooks/use-mobile";

const title = "AP3X Workspace";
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

function Index() {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const layoutRef = useRef<HTMLElement>(null);
  const isMobile = useIsMobile();

  const {
    widgets,
    profileAvatarUrl,
    profileName,
    leftPanelWidth,
    rightPanelWidth,
    leftPanelHidden,
    rightPanelHidden,
  } = useSettings();

  const queryClient = useQueryClient();

  useEffect(() => {
    hydrateSettings();
    if (!hasApi()) return;

    void (async () => {
      await migrateClientPersistence((id) => {
        updateSettings({ activeWallpaperId: id });
      });
      await syncActiveWallpaperFromServer(getSettings().activeWallpaperId);
      void queryClient.invalidateQueries({ queryKey: favoritesQueryKey });
    })();
  }, [queryClient]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const calendar = params.get("calendar");
    if (!calendar) return;

    const reason = params.get("reason");
    params.delete("calendar");
    params.delete("reason");
    const next = params.toString();
    const path = `${window.location.pathname}${next ? `?${next}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", path);

    if (calendar === "connected") {
      toast.success("Google Calendar connected");
      void queryClient.invalidateQueries({ queryKey: calendarStatusQueryKey });
      void queryClient.invalidateQueries({ queryKey: signalsQueryKey });
      return;
    }

    const message =
      reason === "cancelled"
        ? "Google Calendar connection cancelled"
        : "Could not connect Google Calendar";
    toast.error(message);
  }, [queryClient]);

  const ctx = { openSettings: () => setSettingsOpen(true) };
  const left = widgetsForSlot("left", widgets);
  const right = widgetsForSlot("right", widgets);

  const leftVisible = !isMobile && left.length > 0 && !leftPanelHidden;
  const rightVisible = !isMobile && right.length > 0 && !rightPanelHidden;

  const layoutStyle = {
    "--left-panel-width": `${leftPanelWidth}px`,
    "--right-panel-width": `${rightPanelWidth}px`,
  } as CSSProperties;

  useEffect(() => {
    if (isMobile || !layoutRef.current) return;

    const clamp = () => {
      const w = layoutRef.current!.clientWidth;
      const nextLeft = clampPanelWidth(
        leftPanelWidth,
        w,
        rightPanelWidth,
        rightVisible,
      );
      const nextRight = clampPanelWidth(
        rightPanelWidth,
        w,
        leftPanelWidth,
        leftVisible,
      );
      if (nextLeft !== leftPanelWidth || nextRight !== rightPanelWidth) {
        updateSettings({ leftPanelWidth: nextLeft, rightPanelWidth: nextRight });
      }
    };

    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [isMobile, leftPanelWidth, rightPanelWidth, leftVisible, rightVisible]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4 font-sans text-foreground lg:p-6">
      <Wallpaper />

      <main
        ref={layoutRef}
        className="ap3x-workspace relative z-10"
        style={layoutStyle}
        data-left-visible={leftVisible ? "true" : "false"}
        data-right-visible={rightVisible ? "true" : "false"}
      >
        <h1 className="sr-only">AP3X Workspace</h1>

        {!isMobile && leftPanelHidden && left.length > 0 && (
          <PanelRestore side="left" onRestore={() => updateSettings({ leftPanelHidden: false })} />
        )}
        {!isMobile && rightPanelHidden && right.length > 0 && (
          <PanelRestore side="right" onRestore={() => updateSettings({ rightPanelHidden: false })} />
        )}

        {/* Mobile / tablet: stacked left panel */}
        {isMobile && left.length > 0 && (
          <aside className="h-full min-h-0">
            <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-[2.5rem] border border-glass-border bg-glass shadow-[0_8px_32px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.08)] backdrop-blur-3xl">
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

        {/* Desktop: resizable left panel */}
        {leftVisible && (
          <PanelRail
            side="left"
            hidden={false}
            width={leftPanelWidth}
            otherPanelWidth={rightPanelWidth}
            otherPanelVisible={rightVisible}
            containerRef={layoutRef}
            onToggleHidden={() => updateSettings({ leftPanelHidden: true })}
            onWidthCommit={(w) => updateSettings({ leftPanelWidth: w })}
          >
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
          </PanelRail>
        )}

        <section className="relative flex min-h-0 flex-col items-center">
          <div className="absolute top-8 right-0 left-0 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="grid size-9 place-items-center rounded-full border border-glass-border text-muted-foreground/60 opacity-0 shadow-lg backdrop-blur-3xl transition-all hover:text-muted-foreground hover:opacity-100 focus:opacity-100 lg:opacity-70"
            >
              <Search className="size-4" />
            </button>
            <button
              onClick={ctx.openSettings}
              aria-label="Open settings"
              className="grid size-11 place-items-center rounded-full border border-glass-border opacity-80 shadow-xl backdrop-blur-3xl transition-opacity hover:opacity-100"
            >
              <img
                src={profileAvatarUrl ?? defaultAvatarPath}
                alt={profileName}
                className="size-9 rounded-full object-cover"
              />
            </button>
          </div>

          <div className="flex w-full flex-1 flex-col items-center justify-center px-4">
            <p className="hidden text-[10px] tracking-[0.2em] text-muted-foreground/40 uppercase lg:block">
              <kbd className="rounded border border-glass-border px-1.5 py-0.5 font-mono text-[9px]">
                ⌘K
              </kbd>{" "}
              to search
            </p>
          </div>
        </section>

        {/* Desktop: resizable right panel */}
        {rightVisible && (
          <PanelRail
            side="right"
            hidden={false}
            width={rightPanelWidth}
            otherPanelWidth={leftPanelWidth}
            otherPanelVisible={leftVisible}
            containerRef={layoutRef}
            onToggleHidden={() => updateSettings({ rightPanelHidden: true })}
            onWidthCommit={(w) => updateSettings({ rightPanelWidth: w })}
          >
            {right.map((w) => (
              <div key={w.id} className="flex min-h-0 flex-1 flex-col">
                {w.render(ctx)}
              </div>
            ))}
          </PanelRail>
        )}

        {/* Mobile: right panel stacked (feed only on lg+ normally) */}
        {right.length > 0 && isMobile && (
          <aside className="h-full min-h-0">
            <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-[2.5rem] border border-glass-border bg-glass shadow-[0_8px_32px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.08)] backdrop-blur-3xl">
              {right.map((w) => (
                <div key={w.id} className="flex min-h-0 flex-1 flex-col">
                  {w.render(ctx)}
                </div>
              ))}
            </div>
          </aside>
        )}
      </main>

      <SpotlightSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <SettingsSheet open={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}
