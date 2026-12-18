import type { AppMenu, Portion, Variant } from "./types";

const money = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "EUR" });
export const moneyLabel = (minor: number) => money.format(minor / 100);

export function portionLabel(portion: Portion | null) {
  if (!portion) return "Вес не указан";
  if (portion.unit === "serving") return "1 порция";
  if (portion.min === 1000 && portion.max === 1000) {
    if (portion.unit === "ml") return "1 л";
    if (portion.unit === "g") return "1 кг";
  }
  const amount = portion.min === portion.max ? `${portion.min}` : `${portion.min}–${portion.max}`;
  return `${amount} ${{ g: "г", ml: "мл", piece: "шт.", serving: "порция" }[portion.unit]}`;
}

export function allergenNames(variant: Variant, menu: AppMenu) {
  return variant.allergen_estimate.items
    .map(item => menu.allergen_taxonomy.find(a => a.id === item.allergen_id)?.name)
    .filter((name): name is string => !!name)
    .sort((a, b) => a.replaceAll("ё", "е").localeCompare(b.replaceAll("ё", "е"), "ru"));
}

export function pluralDishes(count: number) {
  const mod10 = count % 10, mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} блюдо`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} блюда`;
  return `${count} блюд`;
}
