import { useEffect, useRef, type RefObject } from "react";

export function useSwipeToDismiss(
  sheet: HTMLDivElement | null,
  bodyRef: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  onOpenChange: (open: boolean) => void,
) {
  const onChange = useRef(onOpenChange);
  useEffect(() => {
    onChange.current = onOpenChange;
  }, [onOpenChange]);

  useEffect(() => {
    if (!enabled || !sheet) return;
    const mobile = matchMedia("(max-width: 1023px)");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let gesture: {
      id: number;
      x: number;
      y: number;
      started: number;
      distance: number;
      dragging: boolean;
    } | null = null;
    let closing = false;
    let closeTimer: number | undefined;

    function reset() {
      gesture = null;
      sheet!.style.transition = reducedMotion.matches
        ? "none"
        : "transform 180ms ease-out";
      sheet!.style.transform = "translateY(0)";
      sheet!.style.removeProperty("will-change");
    }
    function start(event: TouchEvent) {
      if (event.touches.length !== 1) {
        if (gesture) reset();
        return;
      }
      if (!mobile.matches || closing || (bodyRef.current?.scrollTop || 0) > 0)
        return;
      // Editing and operating controls must retain their native touch behavior.
      if (
        event.target instanceof Element &&
        event.target.closest(
          "button, input, textarea, select, a, [contenteditable], [role=radio]",
        )
      )
        return;
      const touch = event.touches[0];
      gesture = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        started: performance.now(),
        distance: 0,
        dragging: false,
      };
    }
    function move(event: TouchEvent) {
      if (!gesture) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.identifier !== gesture.id) {
        reset();
        return;
      }
      const dx = touch.clientX - gesture.x;
      const dy = touch.clientY - gesture.y;
      if (!gesture.dragging) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (dy <= 0 || dy < Math.abs(dx) * 1.2) {
          gesture = null;
          return;
        }
        if (!event.cancelable) {
          gesture = null;
          return;
        }
        gesture.dragging = true;
        sheet!.style.animation = "none";
        sheet!.style.transition = "none";
        sheet!.style.willChange = "transform";
      }
      event.preventDefault();
      gesture.distance = Math.max(0, dy);
      sheet!.style.transform = `translateY(${gesture.distance}px)`;
    }
    function end() {
      if (!gesture?.dragging) {
        gesture = null;
        return;
      }
      const { distance, started } = gesture;
      const threshold = Math.min(120, Math.max(72, sheet!.offsetHeight * 0.2));
      const fastSwipe =
        distance >= 40 && distance / (performance.now() - started) > 0.5;
      if (distance < threshold && !fastSwipe) {
        reset();
        return;
      }
      gesture = null;
      closing = true;
      sheet!.style.transition = reducedMotion.matches
        ? "none"
        : "transform 160ms ease-out";
      sheet!.style.transform = "translateY(100%)";
      closeTimer = window.setTimeout(
        () => onChange.current(false),
        reducedMotion.matches ? 0 : 160,
      );
    }
    function cancel() {
      if (gesture) reset();
    }
    function resize() {
      window.clearTimeout(closeTimer);
      closing = false;
      reset();
    }
    sheet.addEventListener("touchstart", start, { passive: true });
    sheet.addEventListener("touchmove", move, { passive: false });
    sheet.addEventListener("touchend", end);
    sheet.addEventListener("touchcancel", cancel);
    mobile.addEventListener("change", resize);
    return () => {
      window.clearTimeout(closeTimer);
      sheet.removeEventListener("touchstart", start);
      sheet.removeEventListener("touchmove", move);
      sheet.removeEventListener("touchend", end);
      sheet.removeEventListener("touchcancel", cancel);
      mobile.removeEventListener("change", resize);
      for (const property of ["animation", "transition", "transform", "will-change"])
        sheet.style.removeProperty(property);
    };
  }, [enabled, sheet, bodyRef]);
}
