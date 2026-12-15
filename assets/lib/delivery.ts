import type { DeliveryZone } from "./types.ts";
import { locale } from "./language.ts";
import geography from "../content/cyprus-places.json" with { type: "json" };

export const deliveryTimeNote = "Доставка во второй половине дня. Точное время согласуем с вами";
const cityAliases: Record<string, string[]> = {
  Никосия: ["nicosia", "lefkosia", "никосия", "лефкосия", "λευκωσία"],
  Ларнака: ["larnaca", "larnaka", "ларнака", "λάρνακα"],
  Лимассол: ["limassol", "lemesos", "лимассол", "λεμεσός"],
  Пафос: ["paphos", "pafos", "пафос", "πάφος"],
};
const normalizeAddress = (address: string) => address.toLocaleLowerCase("ru")
  .normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ς", "σ")
  .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export const addressWords = (address: string): string[] =>
  normalizeAddress(address).match(/\p{L}+/gu) || [];
export const zoneAliases = (zone: DeliveryZone) => [
  zone.city.toLocaleLowerCase("ru"),
  ...(cityAliases[zone.city] || []),
];
const radians = (degrees: number) => degrees * Math.PI / 180;
function nearestCity(point: number[]) {
  const [latitude, longitude] = point.map(radians);
  const distance = (city: number[]) => {
    const [lat, lon] = city.map(radians);
    return Math.sin((lat - latitude) / 2) ** 2
      + Math.cos(latitude) * Math.cos(lat) * Math.sin((lon - longitude) / 2) ** 2;
  };
  return Object.entries(geography.cities).sort((a, b) => distance(a[1]) - distance(b[1]))[0][0];
}
// Name collisions retain every candidate; an explicit city can disambiguate them.
const localities = new Map<string, Set<string>>();
function addLocality(alias: string, city: string) {
  const name = normalizeAddress(alias);
  if (!name) return;
  const cities = localities.get(name) ?? new Set<string>();
  cities.add(city);
  localities.set(name, cities);
}
for (const place of geography.places) {
  const city = nearestCity(place.point);
  for (const alias of place.aliases) addLocality(alias, city);
}
// City names take priority over historical names and village aliases.
for (const [city, aliases] of Object.entries(cityAliases))
  for (const alias of aliases) localities.set(normalizeAddress(alias), new Set([city]));

function matchLocalities(address: string) {
  const normalized = ` ${normalizeAddress(address)} `;
  const candidates: { start: number; end: number; cities: Set<string> }[] = [];
  for (const [name, cities] of localities) {
    let start = normalized.indexOf(` ${name} `);
    while (start !== -1) {
      candidates.push({ start: start + 1, end: start + 1 + name.length, cities });
      start = normalized.indexOf(` ${name} `, start + 1);
    }
  }
  // Match "Pano Pyrgos" before "Pyrgos", for example.
  const matches: typeof candidates = [];
  for (const candidate of candidates.sort((a, b) => (b.end - b.start) - (a.end - a.start)))
    if (!matches.some(match => candidate.start < match.end && candidate.end > match.start))
      matches.push(candidate);
  return { normalized, matches };
}

export function resolveZone(address: string, zones: DeliveryZone[]) {
  const { matches } = matchLocalities(address);
  if (!matches.length) return null;
  // Every location mentioned must agree on a single city/tariff.
  const possible = zones.filter(zone => matches.every(match => match.cities.has(zone.city)));
  return possible.length === 1 ? possible[0] : null;
}

export function hasAddressDetails(address: string) {
  const { normalized, matches } = matchLocalities(address);
  // Indices use UTF-16, as does substring matching.
  const characters = normalized.split("");
  for (const match of matches) characters.fill(" ", match.start, match.end);
  const details = characters.join("");
  const fillers = new Set(["г", "город", "д", "деревня", "село", "поселок", "район", "village", "district", "cyprus", "кипр", "и", "and"]);
  return /\d/.test(details) || addressWords(details).some(word => !fillers.has(word));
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
    new Intl.DateTimeFormat(locale(), { timeZone: "UTC", ...options })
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
