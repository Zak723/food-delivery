import type { Portion, Variant, Menu } from "./types";
export { addressWords, zoneAliases, resolveZone, deliveryDays } from "./delivery";

export const menuPath = new URL(
  document.body.dataset.menuUrl || "/output/menu_delivery/menu.json",
  document.baseURI,
).href;
export const iconPath = (file: string) => new URL(file, menuPath).href;
export const moneyLabel = (amount: number) =>
  new Intl.NumberFormat("ru-RU", { style: "currency", currency: "EUR" }).format(
    amount / 100,
  );
export function portionLabel(portion: Portion | null) {
  if (!portion) return "Вес / объём / количество не указаны";
  if (portion.unit === "serving") return "1 порция · вес не указан";
  if (portion.min === 1000 && portion.max === 1000) {
    if (portion.unit === "ml") return "1 л";
    if (portion.unit === "g") return "1 кг";
  }
  return `${portion.min === portion.max ? portion.min : `${portion.min}–${portion.max}`} ${{ g: "г", ml: "мл", piece: "шт.", serving: "порция" }[portion.unit]}`;
}
export const reviewLabels: Record<string, string> = {
  ambiguous_meat_variant: "Уточнить «свинина/свинина»",
  unusual_volume_unit: "В источнике указан 1 литр: подтвердить",
  possible_same_product_different_pack:
    "Уточнить фасовку двух тыквенных кексов",
  seasonal_availability_unconfirmed: "Проверить сезонную доступность",
};
export function allergenLabel(variant: Variant, menu: Menu) {
  const names = variant.allergen_estimate.items
    .map(
      (item) =>
        menu.allergen_taxonomy.find((a) => a.id === item.allergen_id)?.name,
    )
    .filter((name): name is string => !!name);
  names.sort((a, b) =>
    a.replaceAll("ё", "е").localeCompare(b.replaceAll("ё", "е"), "ru"),
  );
  return "Аллергены: " + (names.join(", ") || "состав нужно уточнить");
}
export { amountRange, basketMeasures } from "./measures.ts";
