import type { Portion, Variant, Menu } from "./types";
import { locale, t } from "./language";
import { word } from "./i18n";
export { addressWords, zoneAliases, resolveZone, deliveryDays } from "./delivery";

export const menuPath = new URL(
  document.body.dataset.menuUrl || "/output/menu_delivery/menu.json",
  document.baseURI,
).href;
export const iconPath = (file: string) => new URL(file, menuPath).href;
export const moneyLabel = (amount: number) =>
  new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR" }).format(
    amount / 100,
  );
export function portionLabel(portion: Portion | null) {
  if (!portion) return t("Вес / объём / количество не указаны", "Weight / volume / quantity not specified");
  if (portion.unit === "serving") return t("1 порция · вес не указан", "1 portion · weight not specified");
  if (portion.min === 1000 && portion.max === 1000) {
    if (portion.unit === "ml") return t("1 л", "1 l");
    if (portion.unit === "g") return t("1 кг", "1 kg");
  }
  return `${portion.min === portion.max ? portion.min : `${portion.min}–${portion.max}`} ${{ g: t("г", "g"), ml: t("мл", "ml"), piece: t("шт.", "pcs"), serving: t("порция", "portion") }[portion.unit]}`;
}
const reviewLabels: Record<string, string> = {
  ambiguous_meat_variant: "Уточнить «свинина/свинина»",
  unusual_volume_unit: "В источнике указан 1 литр: подтвердить",
  possible_same_product_different_pack:
    "Уточнить фасовку двух тыквенных кексов",
  seasonal_availability_unconfirmed: "Проверить сезонную доступность",
};
export const reviewLabel = (flag: string) => word(reviewLabels[flag] || "");
export function allergenLabel(variant: Variant, menu: Menu) {
  const names = variant.allergen_estimate.items
    .map(
      (item) =>
        menu.allergen_taxonomy.find((a) => a.id === item.allergen_id)?.name,
    )
    .filter((name): name is string => !!name)
    .map(word);
  names.sort((a, b) =>
    a.replaceAll("ё", "е").localeCompare(b.replaceAll("ё", "е"), locale()),
  );
  return t("Аллергены: ", "Allergens: ") + (names.join(", ") || t("состав нужно уточнить", "ingredients to be confirmed"));
}
export { amountRange, basketMeasures } from "./measures.ts";
