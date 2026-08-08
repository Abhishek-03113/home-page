import type { ReactNode } from "react";
import { Clock } from "@/components/clock/Clock";
import { MiniCalendar } from "@/components/calendar/MiniCalendar";
import { Favorites } from "@/components/favorites/Favorites";
import { SignalFeed } from "@/components/updates/SignalFeed";

export type WidgetSlot = "left" | "right";

export type WidgetContext = { openSettings: () => void };

export interface HomepageWidget {
  id: string;
  title: string;
  slot: WidgetSlot;
  /** Grow to fill remaining rail space. */
  fill?: boolean;
  render(ctx: WidgetContext): ReactNode;
}

export const widgets: HomepageWidget[] = [
  { id: "clock", title: "Clock", slot: "left", render: () => <Clock /> },
  { id: "calendar", title: "Calendar", slot: "left", render: () => <MiniCalendar /> },
  {
    id: "favorites",
    title: "Station Hub",
    slot: "left",
    fill: true,
    render: (ctx) => <Favorites onManage={ctx.openSettings} />,
  },
  { id: "feed", title: "Signal Feed", slot: "right", fill: true, render: () => <SignalFeed /> },
];

export const widgetsForSlot = (slot: WidgetSlot, enabled: Record<string, boolean>) =>
  widgets.filter((w) => w.slot === slot && enabled[w.id] !== false);