export type { Portion, Variant, Product, Category, DeliveryZone, BasketItem, Menu } from "@shared/types";
import type { Category, DeliveryZone, Product } from "@shared/types";

/** The part of menu.json the app keeps (the full file also has research notes the app never shows). */
export interface AppMenu {
  categories: (Category & { sort_order?: number })[];
  products: Product[];
  allergen_taxonomy: { id: string; name: string }[];
  service: { delivery_zones: DeliveryZone[] };
}
