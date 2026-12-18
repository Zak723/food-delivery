import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readJson, writeJson } from "@/lib/storage";
import type { AppMenu, BasketItem, Product, Variant } from "@/lib/types";
import { useMenu } from "./menu";

const STORAGE_KEY = "fd-basket-v1";
export const itemKey = (item: Pick<BasketItem, "variant_id" | "notes">) => JSON.stringify([item.variant_id, item.notes]);

/** Drops dishes that left the menu and takes current names and prices from it (same rule as the site). */
function reconcile(rows: BasketItem[], menu: AppMenu): BasketItem[] {
  const result: BasketItem[] = [];
  for (const row of rows) {
    const product = menu.products.find(p => p.id === row.product_id);
    const variant = product?.variants.find(v => v.id === row.variant_id);
    const quantity = Math.floor(Number(row.quantity));
    if (!product || !variant || !(quantity > 0)) continue;
    result.push({
      product_id: product.id, product_name: product.name, variant_id: variant.id, variant_name: variant.name,
      price_minor: variant.price_minor, portion: variant.portion,
      notes: typeof row.notes === "string" ? row.notes.slice(0, 300) : "", quantity: Math.min(quantity, 99),
    });
  }
  return result;
}

function useBasketState() {
  const { state } = useMenu();
  const [items, setItems] = useState<BasketItem[]>([]);
  const loaded = useRef(false);
  const [cleared, setCleared] = useState<BasketItem[] | null>(null);

  useEffect(() => {
    if (state.status !== "ready") return;
    if (!loaded.current) {
      loaded.current = true;
      readJson<BasketItem[]>(STORAGE_KEY).then(saved => {
        setItems(current => reconcile([...(saved ?? []), ...current], state.menu));
      });
    } else setItems(current => reconcile(current, state.menu));
  }, [state]);
  useEffect(() => { if (loaded.current) writeJson(STORAGE_KEY, items.length ? items : null); }, [items]);

  const add = useCallback((product: Product, variant: Variant, quantity = 1, notes = "") => {
    const item: BasketItem = {
      product_id: product.id, product_name: product.name, variant_id: variant.id, variant_name: variant.name,
      price_minor: variant.price_minor, portion: variant.portion, notes: notes.trim(), quantity,
    };
    setItems(rows => {
      const key = itemKey(item);
      const previous = rows.find(row => itemKey(row) === key);
      return previous
        ? rows.map(row => itemKey(row) === key ? { ...row, quantity: Math.min(99, row.quantity + quantity) } : row)
        : [...rows, item];
    });
    setCleared(null);
  }, []);
  const change = useCallback((key: string, delta: number) => {
    setItems(rows => rows
      .map(row => itemKey(row) === key ? { ...row, quantity: Math.min(99, row.quantity + delta) } : row)
      .filter(row => row.quantity > 0));
  }, []);
  /** Same rule as the site: rows with the same variant and the same wishes join into one row. */
  /** Same as the site's setVariantQuantity: the dish sheet sets how many portions of a variant are in the basket (0 removes it). */
  const setVariantQuantity = useCallback((product: Product, variant: Variant, target: number, notes = "") => {
    const current = items.filter(row => row.variant_id === variant.id).reduce((sum, row) => sum + row.quantity, 0);
    if (target > current) add(product, variant, target - current, notes);
    else if (target < current) {
      setItems(rows => {
        let remove = Math.max(0, rows.filter(row => row.variant_id === variant.id).reduce((sum, row) => sum + row.quantity, 0) - target);
        // Remove the newest portions first, keeping requests on the rows that stay.
        return rows.slice().reverse().map(row => {
          if (row.variant_id !== variant.id || !remove) return row;
          const reduction = Math.min(row.quantity, remove);
          remove -= reduction;
          return { ...row, quantity: row.quantity - reduction };
        }).reverse().filter(row => row.quantity > 0);
      });
    }
  }, [items, add]);
  const setNotes = useCallback((key: string, notes: string) => {
    setItems(rows => {
      const merged = new Map<string, BasketItem>();
      for (const row of rows.map(row => itemKey(row) === key ? { ...row, notes: notes.trim().slice(0, 300) } : row)) {
        const k = itemKey(row), existing = merged.get(k);
        merged.set(k, existing ? { ...existing, quantity: Math.min(99, existing.quantity + row.quantity) } : row);
      }
      return [...merged.values()];
    });
  }, []);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clear = useCallback(() => {
    setItems(rows => { setCleared(rows); return []; });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setCleared(null), 5000);
  }, []);
  const undoClear = useCallback(() => { setCleared(rows => { if (rows) setItems(rows); return null; }); }, []);
  const completeOrder = useCallback(() => { setItems([]); setCleared(null); }, []);

  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.price_minor * item.quantity, 0);
  const byProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) map.set(item.product_id, (map.get(item.product_id) ?? 0) + item.quantity);
    return map;
  }, [items]);
  return { items, quantity, subtotal, byProduct, add, change, setVariantQuantity, setNotes, clear, undoClear, canUndo: !!cleared, completeOrder };
}

const BasketContext = createContext<ReturnType<typeof useBasketState> | null>(null);
export function BasketProvider({ children }: { children: ReactNode }) {
  const value = useBasketState();
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}
export function useBasket() {
  const value = useContext(BasketContext);
  if (!value) throw new Error("useBasket outside BasketProvider");
  return value;
}
