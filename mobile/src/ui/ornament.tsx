import Svg, { Path } from "react-native-svg";
import { useTheme } from "@/state/theme";

/** A cross-stitch border: the brand's embroidery motif, drawn in the theme's two ornament colors. */
export function StitchBorder({ width, cell = 6 }: { width: number; cell?: number }) {
  const { theme } = useTheme();
  const count = Math.ceil(width / cell);
  const crosses: { x: number; y: number; c: string }[] = [];
  for (let i = 0; i < count; i++) {
    // A repeating diamond 3 stitches high: top and bottom rows on even cells, the middle row between them.
    const phase = i % 4;
    if (phase === 0) crosses.push({ x: i, y: 1, c: theme.ornament1 });
    if (phase === 1 || phase === 3) { crosses.push({ x: i, y: 0, c: theme.ornament2 }); crosses.push({ x: i, y: 2, c: theme.ornament2 }); }
    if (phase === 2) crosses.push({ x: i, y: 1, c: theme.ornament1 });
  }
  const d = (x: number, y: number) => {
    const a = x * cell + 1, b = y * cell + 1, s = cell - 2;
    return `M${a} ${b}l${s} ${s}M${a + s} ${b}l${-s} ${s}`;
  };
  return (
    <Svg width={width} height={cell * 3} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[theme.ornament1, theme.ornament2].map(color => (
        <Path key={color} d={crosses.filter(c => c.c === color).map(c => d(c.x, c.y)).join("")} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      ))}
    </Svg>
  );
}
