import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { dietIndex, fittingVariants, type DietId } from "@/lib/shared";
import type { Product } from "@/lib/types";
import { useMenu } from "./menu";

/** Diet filters (Протеин+, Постное…), shared with the site's rules in assets/lib/diet.ts. */
function useFilterState() {
  const { state } = useMenu();
  const [selected, setSelected] = useState<ReadonlySet<DietId>>(() => new Set());
  const index = useMemo(() => dietIndex(state.status === "ready" ? state.menu : null), [state]);
  /** product id → fitting variant ids; null when no filter is on. */
  const fitting = useMemo(() => {
    if (!selected.size || state.status !== "ready") return null;
    const result = new Map<string, string[]>();
    for (const product of state.menu.products) {
      const ids = fittingVariants(index, product, selected);
      if (ids.length) result.set(product.id, ids);
    }
    return result;
  }, [index, selected, state]);
  const toggle = useCallback((id: DietId) => setSelected(old => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  }), []);
  const reset = useCallback(() => setSelected(new Set()), []);
  /** The variants of a dish to show under the active filters. */
  const variantsOf = useCallback((product: Product) => {
    const ids = fitting?.get(product.id);
    return ids ? product.variants.filter(v => ids.includes(v.id)) : product.variants;
  }, [fitting]);
  return { selected, fitting, toggle, reset, variantsOf };
}

const FilterContext = createContext<ReturnType<typeof useFilterState> | null>(null);
export function FilterProvider({ children }: { children: ReactNode }) {
  const value = useFilterState();
  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}
export function useFilters() {
  const value = useContext(FilterContext);
  if (!value) throw new Error("useFilters outside FilterProvider");
  return value;
}
