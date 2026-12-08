import type { DeliveryZone } from "./types.ts";

export const deliveryTimeNote = "Доставка во второй половине дня. Точное время согласуем с вами";
const cityAliases: Record<string, string[]> = {
  Никосия: ["nicosia", "lefkosia", "никосия", "лефкосия"],
  Ларнака: ["larnaca", "larnaka", "ларнака"],
  Лимассол: ["limassol", "lemesos", "лимассол"],
  Пафос: ["paphos", "pafos", "пафос"],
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
export function deliveryDays(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Nicosia",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now).map((p) => [p.type, p.value]),
  );
  const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", ...options })
      .format(date).replace(/\./g, "");
  return Array.from({ length: 5 }, (_, i) => {
    const date = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + i + 1));
    return {
      value: date.toISOString().slice(0, 10),
      weekday: format(date, { weekday: "short" }),
      number: date.getUTCDate(),
      month: format(date, { month: "short" }),
      label: format(date, { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
    };
  });
}
