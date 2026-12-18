import { locale, t, word } from "@/state/language";
import type { AppMenu, Portion, Variant } from "./types";

export const moneyLabel = (minor: number) =>
  new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR" }).format(minor / 100);

export function portionLabel(portion: Portion | null) {
  if (!portion) return t("Вес не указан", "Weight not specified");
  if (portion.unit === "serving") return t("1 порция", "1 portion");
  if (portion.min === 1000 && portion.max === 1000) {
    if (portion.unit === "ml") return t("1 л", "1 l");
    if (portion.unit === "g") return t("1 кг", "1 kg");
  }
  const amount = portion.min === portion.max ? `${portion.min}` : `${portion.min}–${portion.max}`;
  return `${amount} ${{ g: t("г", "g"), ml: t("мл", "ml"), piece: t("шт.", "pcs"), serving: t("порция", "portion") }[portion.unit]}`;
}

export function allergenNames(variant: Variant, menu: AppMenu) {
  return variant.allergen_estimate.items
    .map(item => menu.allergen_taxonomy.find(a => a.id === item.allergen_id)?.name)
    .filter((name): name is string => !!name)
    .map(word)
    .sort((a, b) => a.replaceAll("ё", "е").localeCompare(b.replaceAll("ё", "е"), locale()));
}

export function pluralDishes(count: number) {
  if (t(false, true)) return `${count} ${count === 1 ? "dish" : "dishes"}`;
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} блюдо`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} блюда`;
  return `${count} блюд`;
}
/** A variant name worth showing ("Порция" is the default name of a dish's only variant). */
export const variantName = (name: string) => (name === "Порция" ? "" : word(name));
