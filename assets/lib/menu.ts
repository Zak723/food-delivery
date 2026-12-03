import type { BasketItem, DeliveryZone, Portion, Variant, Menu } from "./types";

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
export function amountRange(min: number, max: number, unit: Portion["unit"]) {
  const large = (unit === "g" || unit === "ml") && max >= 1000;
  const scale = large ? 1000 : 1;
  const number = (n: number) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 }).format(
      n / scale,
    );
  const label =
    unit === "g"
      ? large
        ? "кг"
        : "г"
      : unit === "ml"
        ? large
          ? "л"
          : "мл"
        : unit === "piece"
          ? "шт."
          : "порция";
  return number(min) + (min === max ? "" : "–" + number(max)) + " " + label;
}
export function basketMeasures(items: BasketItem[]) {
  const sums = {
    g: { min: 0, max: 0 },
    ml: { min: 0, max: 0 },
    piece: { min: 0, max: 0 },
  };
  let incomplete = false;
  for (const item of items) {
    if (!item.portion || item.portion.unit === "serving") {
      incomplete = true;
      continue;
    }
    const sum = sums[item.portion.unit];
    sum.min += item.portion.min * item.quantity;
    sum.max += item.portion.max * item.quantity;
    if (item.portion.unit === "piece") incomplete = true;
  }
  return { sums, incomplete };
}
const cityAliases: Record<string, string[]> = {
  Никосия: ["nicosia", "lefkosia"],
  Ларнака: ["larnaca", "larnaka"],
  Лимассол: ["limassol", "lemesos"],
  Пафос: ["paphos", "pafos"],
};
export const addressWords = (address: string): string[] =>
  address.toLocaleLowerCase("ru").match(/[a-zа-яё]+/giu) || [];
export const zoneAliases = (zone: DeliveryZone) => [
  zone.city.toLocaleLowerCase("ru"),
  ...(cityAliases[zone.city] || []),
];
export function resolveZone(address: string, zones: DeliveryZone[]) {
  const words = addressWords(address);
  const matches = zones.filter((zone) =>
    zoneAliases(zone).some((alias) => words.includes(alias)),
  );
  return matches.length === 1 ? matches[0] : null;
}
export function deliveryDays() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Nicosia",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", ...options })
      .format(date)
      .replace(/\./g, "");
  return Array.from({ length: 5 }, (_, i) => {
    const date = new Date(
      Date.UTC(+parts.year, +parts.month - 1, +parts.day + i + 1),
    );
    return {
      value: date.toISOString().slice(0, 10),
      weekday: format(date, { weekday: "short" }),
      number: date.getUTCDate(),
      month: format(date, { month: "short" }),
      label: format(date, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    };
  });
}
