import { useLayoutEffect, type RefObject } from "react";
import type { Route } from "@/lib/types";

export function useHeader(ref: RefObject<HTMLElement | null>, route: Route) {
  useLayoutEffect(() => {
    const header = ref.current;
    if (!header) return;
    const root = document.documentElement;
    let height = header.offsetHeight,
      visible = true,
      direction = 0,
      travel = 0,
      frame = 0;
    const position = () =>
      Math.max(
        0,
        Math.min(scrollY, Math.max(0, root.scrollHeight - innerHeight)),
      );
    let lastY = position();
    function show(value: boolean) {
      visible = value;
      header!.classList.toggle("is-scroll-hidden", !value);
      root.style.setProperty(
        "--site-header-offset",
        value && route === "catalog" ? height + "px" : "0px",
      );
    }
    function measure() {
      height = header!.offsetHeight;
      root.style.setProperty("--site-header-height", height + "px");
      show(visible);
      lastY = position();
      direction = 0;
      travel = 0;
    }
    function update() {
      frame = 0;
      const y = position(),
        delta = y - lastY;
      lastY = y;
      if (route !== "catalog" || root.classList.contains("sheet-open")) {
        direction = 0;
        travel = 0;
        return;
      }
      if (y <= height || header!.contains(document.activeElement)) {
        show(true);
        direction = 0;
        travel = 0;
        return;
      }
      if (Math.abs(delta) < 1) return;
      if (direction !== Math.sign(delta)) {
        direction = Math.sign(delta);
        travel = 0;
      }
      travel += Math.abs(delta);
      if (travel >= 8) {
        show(direction < 0);
        travel = 0;
      }
    }
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const focus = () => show(true);
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    measure();
    show(route !== "catalog" || lastY <= height);
    window.addEventListener("scroll", scroll, { passive: true });
    header.addEventListener("focusin", focus);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      header.removeEventListener("focusin", focus);
    };
  }, [ref, route]);
}
