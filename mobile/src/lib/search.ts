import type { Product } from "./types";

const normalize = (value: string) => value.toLocaleLowerCase("ru").replaceAll("ё", "е");
// Russian letters typed on an English keyboard layout ("ищкщ" → "борщ" and back).
const en = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.";
const ru = "ёйцукенгшщзхъфывапролджэячсмитьбю";
const swap = (value: string) => [...value].map(ch => {
  const i = en.indexOf(ch);
  if (i >= 0) return ru[i];
  const j = ru.indexOf(ch);
  return j >= 0 ? en[j] : ch;
}).join("");

function haystack(product: Product) {
  return normalize([product.name, ...product.variants.map(v => v.name), ...(product.ingredient_estimate?.items ?? [])].join(" "));
}
/** Every word of the query must appear in the dish name, its variants or its typical ingredients. */
export function searchProducts(products: Product[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return products;
  const match = (ws: string[]) => products.filter(p => { const h = haystack(p); return ws.every(w => h.includes(w)); });
  const found = match(words);
  return found.length ? found : match(words.map(swap));
}
