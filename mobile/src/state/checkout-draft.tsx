import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { readJson, writeJson } from "@/lib/storage";

/** What the guest typed at checkout. Kept on the phone until the order is sent, so leaving checkout or closing the app loses nothing. */
export interface CheckoutDraft {
  name: string;
  contact: string;
  address: string;
  date: string;
  payment: "" | "revolut" | "cash";
  wishes: string;
}
const EMPTY: CheckoutDraft = { name: "", contact: "", address: "", date: "", payment: "", wishes: "" };
const STORAGE_KEY = "fd-checkout-draft-v1";

function useDraftState() {
  const [draft, setDraft] = useState<CheckoutDraft>(EMPTY);
  const loaded = useRef(false);
  useEffect(() => {
    readJson<Partial<CheckoutDraft>>(STORAGE_KEY).then(saved => {
      // Fields typed before the saved draft arrived win.
      if (saved) setDraft(current => {
        const merged = { ...EMPTY };
        for (const key of Object.keys(EMPTY) as (keyof CheckoutDraft)[])
          (merged as any)[key] = current[key] || (typeof saved[key] === "string" ? saved[key] : "");
        return merged;
      });
      loaded.current = true;
    });
  }, []);
  useEffect(() => {
    if (!loaded.current) return;
    const empty = Object.values(draft).every(v => !v);
    writeJson(STORAGE_KEY, empty ? null : draft);
  }, [draft]);
  const update = useCallback(<K extends keyof CheckoutDraft>(key: K, value: CheckoutDraft[K]) => {
    loaded.current = true;
    setDraft(current => ({ ...current, [key]: value }));
  }, []);
  const clear = useCallback(() => { loaded.current = true; setDraft(EMPTY); }, []);
  return { draft, update, clear };
}

const DraftContext = createContext<ReturnType<typeof useDraftState> | null>(null);
export function CheckoutDraftProvider({ children }: { children: ReactNode }) {
  const value = useDraftState();
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}
export function useCheckoutDraft() {
  const value = useContext(DraftContext);
  if (!value) throw new Error("useCheckoutDraft outside CheckoutDraftProvider");
  return value;
}
