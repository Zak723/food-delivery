import { memo, useMemo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { useTheme, type ThemeId } from "@/state/theme";
import { ornaments } from "./ornament-data";

/**
 * The site's theme ornament strip (.fd-ornament): each theme's own two-layer pattern from
 * assets/css/ornament.css, repeated across the width and centered, in ornament-1 / ornament-2.
 * small = .fd-ornament-sm (0.66 scale), as used on the site around the hero and on dish placeholders.
 */
export const Ornament = memo(function Ornament({ width, small = true, colors, flip, style }: {
  width: number; small?: boolean; colors?: [string, string]; flip?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { id, theme } = useTheme();
  const [c1, c2] = colors ?? [theme.ornament1, theme.ornament2];
  const xml = useMemo(() => stripXml(id, width, small ? 0.66 : 1, c1, c2), [id, width, small, c1, c2]);
  const o = ornaments[id];
  const height = o.h * (small ? 0.66 : 1);
  return (
    <View style={[{ width, height, overflow: "hidden" }, flip && { transform: [{ scaleY: -1 }] }, style]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <SvgXml xml={xml} width={width} height={height} />
    </View>
  );
});

function stripXml(id: ThemeId, width: number, scale: number, c1: string, c2: string) {
  const o = ornaments[id];
  const w = o.w * scale, h = o.h * scale;
  const count = Math.ceil(width / w / 2) * 2 + 2;
  // Centered like mask-position: center, so the strip is symmetric on any screen width.
  const start = width / 2 - (count / 2) * w;
  const layer = (l: { vb: readonly number[]; inner: string }, color: string, key: string) =>
    `<g id="${key}" fill="${color}" transform="scale(${w / l.vb[0]} ${h / l.vb[1]})">${l.inner.replace(/__C__/g, color)}</g>`;
  let uses = "";
  for (let i = 0; i < count; i++) uses += `<use href="#t" x="${(start + i * w).toFixed(2)}" y="0"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}">` +
    `<defs><g id="t">${layer(o.a, c1, "a")}${layer(o.b, c2, "b")}</g></defs>${uses}</svg>`;
}
