import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { readJson, writeJson } from "@/lib/storage";

/** Same four themes and semantic colors as the site's design system (assets/css/tokens.css). */
export const themes = {
  rushnik: {
    name: "Рушник", dark: false,
    bg: "#fbf9f5", surface: "#ffffff", surfaceSunken: "#f1ebe2", line: "#e4dcd1", lineStrong: "#998b7e",
    ink: "#1c1917", inkMuted: "#5c534c", brand: "#b3141b", brandStrong: "#1c1917", brandStrongPressed: "#1c1917", onBrand: "#ffffff", onHero: "#ffffff",
    brandSoft: "#f3e7c9", brandSoftInk: "#6e5210", select: "#1c1917", selectSoft: "#f3e7c9", selectSoftInk: "#6e5210",
    danger: "#b3141b", dangerSoft: "#f8dcdc", dangerSoftInk: "#8f1015", success: "#3d6b35", successSoft: "#e3eddb",
    ornament1: "#b3141b", ornament2: "#1c1917", heroInk: "#ffffff", heroAccent: "#f0c04e", warningSoft: "#fbecc8", warningSoftInk: "#7a4f00", overlay: "rgba(28,25,23,0.5)",
  },
  gzhel: {
    name: "Гжель", dark: false,
    bg: "#f5f8fc", surface: "#ffffff", surfaceSunken: "#e3ebf7", line: "#d3deef", lineStrong: "#7d8fb3",
    ink: "#0f2147", inkMuted: "#44557a", brand: "#1d4e9e", brandStrong: "#1d4e9e", brandStrongPressed: "#163d7d", onBrand: "#ffffff", onHero: "#ffffff",
    brandSoft: "#fde6d8", brandSoftInk: "#a6400f", select: "#1d4e9e", selectSoft: "#ebeff6", selectSoftInk: "#1d4e9e",
    danger: "#b3261e", dangerSoft: "#f9e1dc", dangerSoftInk: "#a3221b", success: "#2f6b3a", successSoft: "#e0efe2",
    ornament1: "#1d4e9e", ornament2: "#7ea3d8", heroInk: "#ffffff", heroAccent: "#9cc0f0", warningSoft: "#fbecc8", warningSoftInk: "#7a4f00", overlay: "rgba(15,33,71,0.5)",
  },
  khokhloma: {
    name: "Хохлома", dark: true,
    bg: "#1a1210", surface: "#241915", surfaceSunken: "#2e221c", line: "#3a2b24", lineStrong: "#86725f",
    ink: "#f6ead3", inkMuted: "#cdbb9d", brand: "#c8321e", brandStrong: "#e0a526", brandStrongPressed: "#e0a526", onBrand: "#1a1210", onHero: "#ffffff",
    brandSoft: "#3d2a10", brandSoftInk: "#f0c04e", select: "#e0a526", selectSoft: "#3d2a10", selectSoftInk: "#f0c04e",
    danger: "#f2867a", dangerSoft: "#3d1d19", dangerSoftInk: "#f6a399", success: "#9fd18f", successSoft: "#22321e",
    ornament1: "#c8321e", ornament2: "#e0a526", heroInk: "#f0c04e", heroAccent: "#1a1210", warningSoft: "#3a2d12", warningSoftInk: "#f1c46a", overlay: "rgba(0,0,0,0.65)",
  },
  len: {
    name: "Лён", dark: false,
    bg: "#fbf6ee", surface: "#ffffff", surfaceSunken: "#f3ebdf", line: "#e6dccd", lineStrong: "#9a8672",
    ink: "#2a1d16", inkMuted: "#6b5848", brand: "#e2581c", brandStrong: "#b8410c", brandStrongPressed: "#b8410c", onBrand: "#ffffff", onHero: "#ffffff",
    brandSoft: "#fde3d3", brandSoftInk: "#a63a0a", select: "#3d6b35", selectSoft: "#e3eddb", selectSoftInk: "#3d6b35",
    danger: "#b3261e", dangerSoft: "#f9e1dc", dangerSoftInk: "#a3221b", success: "#3d6b35", successSoft: "#e3eddb",
    ornament1: "#b3261e", ornament2: "#3d6b35", heroInk: "#ffffff", heroAccent: "#1f3d1a", warningSoft: "#fbecc8", warningSoftInk: "#7a4f00", overlay: "rgba(42,29,22,0.5)",
  },
} as const;
export type ThemeId = keyof typeof themes;
export type Theme = (typeof themes)[ThemeId];
export const themeIds = Object.keys(themes) as ThemeId[];

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;
export const radius = { sm: 6, md: 10, lg: 16, xl: 24, pill: 999 } as const;
export const font = {
  regular: "Geist_400Regular", medium: "Geist_500Medium", semibold: "Geist_600SemiBold", bold: "Geist_700Bold",
  script: "Pacifico_400Regular",
} as const;

const STORAGE_KEY = "fd-theme";
const ThemeContext = createContext<{ id: ThemeId; theme: Theme; setTheme: (id: ThemeId) => void } | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<ThemeId>("rushnik");
  useEffect(() => {
    readJson<string>(STORAGE_KEY).then(saved => { if (saved && saved in themes) setId(saved as ThemeId); });
  }, []);
  const value = useMemo(() => ({
    id, theme: themes[id],
    setTheme: (next: ThemeId) => { setId(next); writeJson(STORAGE_KEY, next); },
  }), [id]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme outside ThemeProvider");
  return value;
}
