import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { BasketItem, Menu, Product, Variant } from "@/lib/types";

/** The basket survives a page reload; it is checked against the current menu on load. */
const STORAGE_KEY = "fd-basket-v1";
/** How long "Корзина очищена · Вернуть" stays available. */
export const UNDO_CLEAR_MS = 3000;
function readStored(): BasketItem[] {
  try {
    const rows = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}
/** Drops dishes and variants that left the menu; takes names, prices and portions from the menu. */
export function reconcileBasket(rows: unknown[], menu: Menu): BasketItem[] {
  const result: BasketItem[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const stored = row as Partial<BasketItem>;
    const product = menu.products.find(p => p.id === stored.product_id);
    const variant = product?.variants.find(v => v.id === stored.variant_id);
    const quantity = Math.floor(Number(stored.quantity));
    if (!product || !variant || !(quantity > 0)) continue;
    result.push({
      product_id: product.id,
      product_name: product.name,
      variant_id: variant.id,
      variant_name: variant.name,
      price_minor: variant.price_minor,
      portion: variant.portion,
      notes: typeof stored.notes === "string" ? stored.notes.slice(0, 500) : "",
      quantity: Math.min(quantity, 99),
    });
  }
  return result;
}

const itemKey = (item: BasketItem) =>
  JSON.stringify([item.variant_id, item.notes]);
/** Joins rows with the same variant and wishes, keeping the first row's position. */
function mergeRows(rows: BasketItem[]) {
  const merged = new Map<string, BasketItem>();
  for (const row of rows) {
    const key = itemKey(row);
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, quantity: existing.quantity + row.quantity } : row);
  }
  return [...merged.values()];
}
function useBasketState() {
  const [items, setItems] = useState<BasketItem[]>([]);
  const restored = useRef(false);
  const [cleared, setCleared] = useState<BasketItem[] | null>(null);
  const undoTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!restored.current) return;
    try {
      if (items.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* storage unavailable: the basket still works for this visit */ }
  }, [items]);
  useEffect(() => () => window.clearTimeout(undoTimer.current), []);
  const restore = useCallback((menu: Menu) => {
    if (restored.current) return;
    restored.current = true;
    const saved = reconcileBasket(readStored(), menu);
    // Items added before the menu check finished stay; saved rows go first.
    setItems(rows => mergeRows([...saved, ...rows]));
  }, []);
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + item.price_minor * item.quantity,
    0,
  );
  const quantities = useMemo(() => {
    const result = new Map<string, number>();
    for (const item of items)
      result.set(
        item.variant_id,
        (result.get(item.variant_id) || 0) + item.quantity,
      );
    return result;
  }, [items]);
  function add(
    product: Product,
    variant: Variant,
    quantity: number,
    notes: string,
  ) {
    const item: BasketItem = {
      product_id: product.id,
      product_name: product.name,
      variant_id: variant.id,
      variant_name: variant.name,
      price_minor: variant.price_minor,
      portion: variant.portion,
      notes: notes.trim(),
      quantity,
    };
    const key = itemKey(item);
    const previous = items.find((row) => itemKey(row) === key);
    const next = { ...item, quantity: (previous?.quantity || 0) + quantity };
    setItems((rows) =>
      previous
        ? rows.map((row) => (itemKey(row) === key ? next : row))
        : [...rows, next],
    );
    window.dispatchEvent(
      new CustomEvent("menu:add", {
        detail: { ...next, added_quantity: quantity },
      }),
    );
  }
  function change(key: string, delta: number) {
    setItems((rows) =>
      rows
        .map((row) =>
          itemKey(row) === key
            ? { ...row, quantity: row.quantity + delta }
            : row,
        )
        .filter((row) => row.quantity > 0),
    );
  }
  function setVariantQuantity(product: Product, variant: Variant, target: number, notes: string) {
    const current = quantities.get(variant.id) || 0;
    if (target > current) {
      add(product, variant, target - current, notes);
    } else if (target < current) {
      setItems(rows => {
        let remove = Math.max(0, rows.filter(row => row.variant_id === variant.id).reduce((sum, row) => sum + row.quantity, 0) - target);
        // Remove the newest portions first, preserving wishes on retained rows.
        return rows.slice().reverse().map(row => {
          if (row.variant_id !== variant.id || !remove) return row;
          const reduction = Math.min(row.quantity, remove);
          remove -= reduction;
          return { ...row, quantity: row.quantity - reduction };
        }).reverse().filter(row => row.quantity > 0);
      });
    }
  }
  function completeOrder(submitted: BasketItem[]) {
    const sent = new Map<string, number>();
    for (const item of submitted)
      sent.set(itemKey(item), (sent.get(itemKey(item)) || 0) + item.quantity);
    // Keep any items added while the previous order was in flight.
    setItems(rows => rows.map(row => ({ ...row, quantity: row.quantity - (sent.get(itemKey(row)) || 0) }))
      .filter(row => row.quantity > 0));
  }
  function clear() {
    if (!items.length) return;
    window.clearTimeout(undoTimer.current);
    setCleared(items);
    setItems([]);
    undoTimer.current = window.setTimeout(() => setCleared(null), UNDO_CLEAR_MS);
  }
  function undoClear() {
    if (!cleared) return;
    window.clearTimeout(undoTimer.current);
    setItems(rows => mergeRows([...cleared, ...rows]));
    setCleared(null);
  }
  function updateNotes(key: string, notes: string) {
    setItems(rows => {
      if (!rows.some(row => itemKey(row) === key)) return rows;
      const merged = new Map<string, BasketItem>();
      for (const row of rows) {
        const next = itemKey(row) === key ? { ...row, notes: notes.trim() } : row;
        const nextKey = itemKey(next);
        const existing = merged.get(nextKey);
        merged.set(nextKey, existing
          ? { ...existing, quantity: existing.quantity + next.quantity }
          : next);
      }
      return [...merged.values()];
    });
  }
  return { items, quantity, subtotal, quantities, add, change, setVariantQuantity, updateNotes, completeOrder, itemKey, restore, clear, undoClear, canUndoClear: !!cleared };
}
const BasketContext = createContext<ReturnType<typeof useBasketState> | null>(
  null,
);
export function BasketProvider({ children }: { children: ReactNode }) {
  const basket = useBasketState();
  return (
    <BasketContext.Provider value={basket}>{children}</BasketContext.Provider>
  );
}
export function useBasket() {
  const basket = useContext(BasketContext);
  if (!basket) throw new Error("BasketProvider is required");
  return basket;
}
