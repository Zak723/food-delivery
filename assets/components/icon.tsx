import type { CSSProperties } from "react";
import { iconPath } from "@/lib/menu";
import { cn } from "@/lib/utils";

/**
 * Decorative icon from output/menu_delivery/icons, drawn as a CSS mask so it
 * takes the text color of the current theme instead of the color baked into the SVG.
 */
export function Icon({ src, size = 20, className }: { src: string; size?: number; className?: string }) {
  const style = { "--icon": `url("${iconPath(src)}")`, "--icon-size": `${size}px` } as CSSProperties;
  return <span className={cn("ui-icon", className)} data-icon={src} style={style} aria-hidden="true" />;
}
