import { useCallback, useRef, type RefObject } from "react";
import { CENTER_MIN_WIDTH, PANEL_MAX_WIDTH, PANEL_MIN_WIDTH } from "@/state/settings";

export { PANEL_MIN_WIDTH, PANEL_MAX_WIDTH, CENTER_MIN_WIDTH, DEFAULT_PANEL_WIDTH } from "@/state/settings";

type Side = "left" | "right";

type Options = {
  side: Side;
  width: number;
  onCommit: (width: number) => void;
  containerRef: RefObject<HTMLElement | null>;
  otherPanelWidth: number;
  otherPanelVisible: boolean;
  min?: number;
  max?: number;
};

function clampWidth(
  width: number,
  min: number,
  max: number,
  containerWidth: number,
  otherPanelWidth: number,
  otherPanelVisible: boolean,
) {
  const other = otherPanelVisible ? otherPanelWidth : 0;
  const gap = 64; // matches lg:gap-8 (2rem × 2 gaps approx)
  const maxByViewport = Math.max(min, containerWidth - other - CENTER_MIN_WIDTH - gap);
  return Math.min(max, maxByViewport, Math.max(min, width));
}

export function useResizablePanel({
  side,
  width,
  onCommit,
  containerRef,
  otherPanelWidth,
  otherPanelVisible,
  min = PANEL_MIN_WIDTH,
  max = PANEL_MAX_WIDTH,
}: Options) {
  const dragging = useRef(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const cssVar = side === "left" ? "--left-panel-width" : "--right-panel-width";

  const setCssWidth = useCallback(
    (px: number) => {
      const el = containerRef.current;
      if (!el) return;
      el.style.setProperty(cssVar, `${px}px`);
    },
    [containerRef, cssVar],
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragging.current = true;
      startX.current = e.clientX;
      startWidth.current = width;
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    },
    [width],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current) return;
      const container = containerRef.current;
      if (!container) return;

      const delta = e.clientX - startX.current;
      const raw = side === "left" ? startWidth.current + delta : startWidth.current - delta;
      const clamped = clampWidth(
        raw,
        min,
        max,
        container.clientWidth,
        otherPanelWidth,
        otherPanelVisible,
      );
      setCssWidth(clamped);
    },
    [side, min, max, containerRef, otherPanelWidth, otherPanelVisible, setCssWidth],
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragging.current) return;
      dragging.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";

      const container = containerRef.current;
      if (!container) return;

      const delta = e.clientX - startX.current;
      const raw = side === "left" ? startWidth.current + delta : startWidth.current - delta;
      const clamped = clampWidth(
        raw,
        min,
        max,
        container.clientWidth,
        otherPanelWidth,
        otherPanelVisible,
      );
      onCommit(clamped);
    },
    [side, min, max, containerRef, otherPanelWidth, otherPanelVisible, onCommit],
  );

  return { onPointerDown, onPointerMove, onPointerUp };
}

export function clampPanelWidth(
  width: number,
  containerWidth: number,
  otherPanelWidth: number,
  otherPanelVisible: boolean,
  min = PANEL_MIN_WIDTH,
  max = PANEL_MAX_WIDTH,
) {
  return clampWidth(width, min, max, containerWidth, otherPanelWidth, otherPanelVisible);
}
