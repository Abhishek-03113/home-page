import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { useResizablePanel } from "@/hooks/use-resizable-panel";

const RAIL =
  "relative flex h-full min-h-0 flex-col overflow-hidden rounded-[2.5rem] border border-glass-border bg-glass shadow-[0_8px_32px_rgba(0,0,0,0.3),inset_0_1px_1px_rgba(255,255,255,0.08)] backdrop-blur-3xl";

type Side = "left" | "right";

type PanelRailProps = {
  side: Side;
  hidden: boolean;
  width: number;
  otherPanelWidth: number;
  otherPanelVisible: boolean;
  containerRef: RefObject<HTMLElement | null>;
  onToggleHidden: () => void;
  onWidthCommit: (width: number) => void;
  children: ReactNode;
};

export function PanelRail({
  side,
  hidden,
  width,
  otherPanelWidth,
  otherPanelVisible,
  containerRef,
  onToggleHidden,
  onWidthCommit,
  children,
}: PanelRailProps) {
  const resize = useResizablePanel({
    side,
    width,
    onCommit: onWidthCommit,
    containerRef,
    otherPanelWidth,
    otherPanelVisible,
  });

  const CloseIcon = side === "left" ? ChevronLeft : ChevronRight;

  return (
    <aside
      className={`ap3x-panel ap3x-panel-${side} h-full min-h-0 transition-[opacity,transform] duration-300 ${
        hidden ? "ap3x-panel-hidden" : ""
      }`}
      data-side={side}
      aria-hidden={hidden}
    >
      <div className={RAIL}>
        <button
          type="button"
          onClick={onToggleHidden}
          aria-label={side === "left" ? "Hide Station Hub" : "Hide Signal Feed"}
          title={side === "left" ? "Hide Station Hub" : "Hide Signal Feed"}
          className="group absolute top-4 z-10 inline-flex size-8 items-center justify-center rounded-lg border border-glass-border bg-background/40 text-muted-foreground/70 backdrop-blur-md transition-all duration-200 hover:border-accent/50 hover:bg-accent/10 hover:text-accent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          style={side === "left" ? { right: "1rem" } : { left: "1rem" }}
        >
          <CloseIcon className="size-[18px]" strokeWidth={2.5} aria-hidden />
          <span className="pointer-events-none absolute inset-0 -z-10 rounded-lg bg-accent/20 opacity-0 blur-md transition-opacity duration-200 group-hover:opacity-100" />
        </button>

        {children}

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize ${side} panel`}
          className={`ap3x-resize-handle ${side === "left" ? "ap3x-resize-handle-left" : "ap3x-resize-handle-right"}`}
          onPointerDown={resize.onPointerDown}
          onPointerMove={resize.onPointerMove}
          onPointerUp={resize.onPointerUp}
          onPointerCancel={resize.onPointerUp}
        />
      </div>
    </aside>
  );
}

type PanelRestoreProps = {
  side: Side;
  onRestore: () => void;
};

export function PanelRestore({ side, onRestore }: PanelRestoreProps) {
  const OpenIcon = side === "left" ? ChevronRight : ChevronLeft;
  const label = side === "left" ? "Station Hub" : "Signal Feed";

  return (
    <button
      type="button"
      onClick={onRestore}
      aria-label={`Show ${label}`}
      title={`Show ${label}`}
      className={[
        "group absolute top-4 z-40 flex flex-col items-center gap-2",
        "rounded-xl border border-glass-border bg-glass px-1.5 py-2",
        "text-muted-foreground/50 backdrop-blur-xl transition-all duration-300",
        "hover:border-accent/40 hover:bg-accent/10 hover:text-accent",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
        side === "left" ? "left-0" : "right-0",
      ].join(" ")}
    >
      <OpenIcon className="size-[18px] shrink-0" strokeWidth={2.5} aria-hidden />
      <span className="h-8 w-1 rounded-full bg-accent/0 transition-colors duration-500 group-hover:bg-accent/40" />
    </button>
  );
}
