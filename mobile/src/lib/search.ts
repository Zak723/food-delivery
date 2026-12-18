import { searchEntry, searchRanked, type SearchEntry } from "@shared/search";
import { dishDescription, dishName, word } from "@/state/language";
import type { AppMenu, Product } from "./types";

const both = (ru: string, shown: string) => (ru === shown ? ru : `${shown} ${ru}`);

/** Same fields and ranking as the site's catalog search: typos forgiven, English keyboard layout read as Russian. */
export function searchIndex(menu: AppMenu) {
  return new Map<string, SearchEntry>(menu.products.map(product => [product.id, searchEntry([
    both(product.name, dishName(product.id, product.name)),
    product.variants.map(v => both(v.name, word(v.name))).join(" "),
    [
      ...(product.ingredient_estimate?.items ?? []).map(item => both(item, word(item))),
      ...product.category_ids.map(id => word(menu.categories.find(c => c.id === id)?.name ?? "")),
    ].join(" "),
    dishDescription(product),
  ])]));
}
export function searchProducts(products: Product[], query: string, index: Map<string, SearchEntry>) {
  return query.trim() ? searchRanked(query, products, product => index.get(product.id)!) : products;
}
