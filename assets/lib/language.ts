export const languages = [
  { id: "ru", label: "РУ", name: "Русский" },
  { id: "en", label: "EN", name: "English" },
] as const;
export type Language = (typeof languages)[number]["id"];
export const defaultLanguage: Language = "ru";
export const languageStorageKey = "fd-language";

// The order server shares some of these modules and never switches the language:
// kitchen messages stay Russian.
let language: Language = defaultLanguage;
const listeners = new Set<() => void>();

export const currentLanguage = (): Language => language;
export const locale = () => (language === "en" ? "en-GB" : "ru-RU");
/** Picks the text for the current language. */
export const t = <T>(ru: T, en: T): T => (language === "en" ? en : ru);

export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function isLanguage(value: unknown): value is Language {
  return languages.some((item) => item.id === value);
}
function savedLanguage(): Language {
  try {
    const saved = localStorage.getItem(languageStorageKey);
    return isLanguage(saved) ? saved : defaultLanguage;
  } catch {
    return defaultLanguage;
  }
}
/** Sets the saved language before React renders the page. */
export function initLanguage() {
  applyLanguage(savedLanguage(), false);
}
export function applyLanguage(id: Language, save = true) {
  language = id;
  // The mobile app shares this module and has no document.
  if (typeof document !== "undefined") document.documentElement.lang = id;
  listeners.forEach((listener) => listener());
  if (!save) return;
  try {
    localStorage.setItem(languageStorageKey, id);
  } catch {
    // Private mode or blocked storage: the language still applies for this visit.
  }
}
