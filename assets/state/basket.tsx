import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { BasketItem, Product, Variant } from "@/lib/types";

const itemKey = (item: BasketItem) =>
  JSON.stringify([item.variant_id, item.notes]);
function useBasketState() {
  const [items, setItems] = useState<BasketItem[]>([]);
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
  return { items, quantity, subtotal, quantities, add, change, setVariantQuantity, updateNotes, completeOrder, itemKey };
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
