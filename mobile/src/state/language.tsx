import { useSyncExternalStore } from "react";
import { applyLanguage, currentLanguage, subscribeLanguage, type Language } from "@shared/language";
import { readJson, writeJson } from "@/lib/storage";

// The site's language module is shared: t(), word(), dishName(), search and delivery days all follow it.
export { t, locale, languages, type Language } from "@shared/language";
export { word, dishName, dishDescription, timeNoteLabel } from "@shared/i18n";

const STORAGE_KEY = "fd-language";
export async function restoreLanguage() {
  const saved = await readJson<string>(STORAGE_KEY);
  if (saved === "en" || saved === "ru") applyLanguage(saved, false);
}
export function setLanguage(id: Language) {
  applyLanguage(id, false);
  writeJson(STORAGE_KEY, id);
}
/** Re-renders the component when the language changes; returns the current one. */
export const useLanguage = () => useSyncExternalStore(subscribeLanguage, currentLanguage, currentLanguage);
