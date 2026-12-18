import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { MENU_URL } from "@/lib/config";
import { readJson, writeJson } from "@/lib/storage";
import type { AppMenu } from "@/lib/types";

const CACHE_KEY = "fd-menu-v1";
type MenuState =
  | { status: "loading"; menu: null }
  | { status: "ready"; menu: AppMenu; stale: boolean }
  | { status: "error"; menu: null };

/** Keeps only what the app shows: the full menu.json carries research notes and is several times larger. */
function slim(raw: any): AppMenu {
  return {
    categories: [...raw.categories]
      .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((c: any) => ({ id: c.id, name: c.name, icon_svg: c.icon_svg, sort_order: c.sort_order })),
    products: raw.products.map((p: any) => ({
      id: p.id, name: p.name, description: p.description, category_ids: p.category_ids, review_flags: p.review_flags ?? [],
      image_url: p.image_url ?? null, image_small_url: p.image_small_url ?? null, image_alt: p.image_alt,
      ingredient_estimate: p.ingredient_estimate ? { ...p.ingredient_estimate, source_ids: [] } : undefined,
      variants: p.variants.map((v: any) => ({
        id: v.id, name: v.name, price_minor: v.price_minor, portion: v.portion,
        allergen_estimate: { items: (v.allergen_estimate?.items ?? []).map((i: any) => ({ allergen_id: i.allergen_id })) },
      })),
    })),
    allergen_taxonomy: raw.allergen_taxonomy.map((a: any) => ({ id: a.id, name: a.name })),
    service: { delivery_zones: raw.service.delivery_zones.map((z: any) => ({ city: z.city, fee_minor: z.fee_minor })) },
  };
}

const MenuContext = createContext<{ state: MenuState; reload: () => Promise<void> } | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MenuState>({ status: "loading", menu: null });
  const reload = useCallback(async () => {
    try {
      const response = await fetch(MENU_URL, { headers: { "Cache-Control": "no-cache" } });
      if (!response.ok) throw new Error(String(response.status));
      const menu = slim(await response.json());
      setState({ status: "ready", menu, stale: false });
      writeJson(CACHE_KEY, menu);
    } catch {
      // Offline: keep the saved menu if there is one.
      setState(current => current.status === "ready" ? { ...current, stale: true } : { status: "error", menu: null });
    }
  }, []);
  useEffect(() => {
    readJson<AppMenu>(CACHE_KEY).then(cached => {
      if (cached) setState(current => current.status === "loading" ? { status: "ready", menu: cached, stale: true } : current);
    });
    reload();
  }, [reload]);
  return <MenuContext.Provider value={{ state, reload }}>{children}</MenuContext.Provider>;
}
export function useMenu() {
  const value = useContext(MenuContext);
  if (!value) throw new Error("useMenu outside MenuProvider");
  return value;
}
