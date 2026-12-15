import { useSyncExternalStore } from "react";
import { currentLanguage, subscribeLanguage } from "@/lib/language";

/** The site language. Call it in every component that shows t() texts, so a switch re-renders it. */
export const useLanguage = () => useSyncExternalStore(subscribeLanguage, currentLanguage);
