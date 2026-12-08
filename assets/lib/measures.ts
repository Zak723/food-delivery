import type { BasketItem, Portion } from "./types.ts";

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
