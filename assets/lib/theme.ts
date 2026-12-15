export const themes = [
  { id: "rushnik", name: "Рушник", en: "Rushnyk", swatch: ["#b3141b", "#1c1917"] },
  { id: "gzhel", name: "Гжель", en: "Gzhel", swatch: ["#1d4e9e", "#7ea3d8"] },
  { id: "khokhloma", name: "Хохлома", en: "Khokhloma", swatch: ["#e0a526", "#1a1210"] },
  { id: "len", name: "Лён", en: "Linen", swatch: ["#e2581c", "#3d6b35"] },
] as const;
export type ThemeId = (typeof themes)[number]["id"];
export const defaultTheme: ThemeId = "rushnik";
export const themeStorageKey = "fd-theme";

export function isTheme(value: unknown): value is ThemeId {
  return themes.some((theme) => theme.id === value);
}
export function currentTheme(): ThemeId {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : defaultTheme;
}
function savedTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(themeStorageKey);
    return isTheme(saved) ? saved : defaultTheme;
  } catch {
    return defaultTheme;
  }
}
/** Sets the saved theme on <html> before React renders the page. */
export function initTheme() {
  applyTheme(savedTheme(), false);
}
export function applyTheme(id: ThemeId, save = true) {
  const root = document.documentElement;
  root.dataset.theme = id;
  // Browser chrome follows the page background of the theme.
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(root).getPropertyValue("--bg").trim() || meta.content;
  if (!save) return;
  try {
    localStorage.setItem(themeStorageKey, id);
  } catch {
    // Private mode or blocked storage: the theme still applies for this visit.
  }
}
