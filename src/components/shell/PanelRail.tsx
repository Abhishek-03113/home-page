import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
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

  const CloseIcon = side === "left" ? PanelLeftClose : PanelRightClose;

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
          className="absolute top-4 z-10 rounded-lg p-1.5 text-muted-foreground/50 transition-colors hover:bg-foreground/5 hover:text-muted-foreground"
          style={side === "left" ? { right: "1rem" } : { left: "1rem" }}
        >
          <CloseIcon className="size-3.5" />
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
  const OpenIcon = side === "left" ? PanelLeftOpen : PanelRightOpen;
  const label = side === "left" ? "Station Hub" : "Signal Feed";

  return (
    <button
      type="button"
      onClick={onRestore}
      aria-label={`Show ${label}`}
      title={`Show ${label}`}
      className={[
        "absolute top-4 z-40",
        "inline-flex items-center gap-2 border border-glass-border bg-background/90 px-3 py-2.5",
        "text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground",
        "shadow-[0_8px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]",
        "backdrop-blur-xl transition-all hover:border-accent/50 hover:bg-background hover:text-accent",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
        side === "left"
          ? "left-0 rounded-r-full border-l-0 pl-2"
          : "right-0 flex-row-reverse rounded-l-full border-r-0 pr-2",
      ].join(" ")}
    >
      <OpenIcon className="size-4 shrink-0" aria-hidden />
      <span>{label}</span>
    </button>
  );
}
