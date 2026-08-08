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
  const label = side === "left" ? "Show Station Hub" : "Show Signal Feed";

  return (
    <button
      type="button"
      onClick={onRestore}
      aria-label={label}
      className={`ap3x-panel-restore ap3x-panel-restore-${side}`}
    >
      <OpenIcon className="size-3.5" />
    </button>
  );
}
