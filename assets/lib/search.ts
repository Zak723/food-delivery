import { currentLanguage } from "./language";

// Catalog search: every word of the query must match somewhere in the dish,
// small typos are forgiven, and text typed in the English keyboard layout
// (",jhol") is read as Russian ("борщ").

export const normalize = (text: string) =>
  text.toLocaleLowerCase("ru").replaceAll("ё", "е");

const words = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// ЙЦУКЕН keys on a QWERTY keyboard, lower case.
const LAYOUT_EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,./";
const LAYOUT_RU = "ёйцукенгшщзхъфывапролджэячсмитьбю.";
const enToRu = new Map([...LAYOUT_EN].map((ch, i) => [ch, LAYOUT_RU[i]]));

/** Re-reads text typed in the English layout as Russian, or null if it has no Latin letters. */
export function fromEnglishLayout(text: string) {
  if (!/[a-z]/.test(text)) return null;
  return [...text].map((ch) => enToRu.get(ch) ?? ch).join("");
}

/** Optimal string alignment distance (a swap of two neighbours counts as one edit), capped at max + 1. */
function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d = Math.min(d, prev2[j - 2] + 1);
      row.push(d);
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

const allowedTypos = (word: string) => (word.length >= 5 ? 2 : word.length >= 4 ? 1 : 0);
// Typos are looked for only in the dish name and variant names: the long
// details and description fields would match almost anything with a typo.
const FUZZY_FIELDS = 2;

/** Fewest typos between a query word and a dish word (whole, or its start while typing); Infinity if too many. */
function typos(query: string, word: string) {
  const max = allowedTypos(query);
  if (!max || word.length < query.length - max) return Infinity;
  let best = distance(query, word, max);
  // The person may still be typing: compare with the start of the word, one typo at most.
  for (let len = query.length - 1; len <= query.length + 1 && len < word.length; len++)
    if (distance(query, word.slice(0, len), 1) <= 1) best = Math.min(best, 1);
  return best <= max ? best : Infinity;
}

export type SearchField = { text: string; words: string[] };
export type SearchEntry = SearchField[];

/** Fields in rank order: the first ones weigh more (name, variants, details, description). */
export const searchEntry = (fields: string[]): SearchEntry =>
  fields.map((field) => {
    const text = normalize(field);
    return { text, words: words(text) };
  });

const exactRank = (word: string, entry: SearchEntry) => {
  const i = entry.findIndex((field) => field.text.includes(word));
  return i < 0 ? Infinity : i;
};
// A typo costs more than any field difference, so closer spellings come first.
const TYPO_COST = 10;
const fuzzyRank = (word: string, entry: SearchEntry) => {
  let best = Infinity;
  entry.slice(0, FUZZY_FIELDS).forEach((field, i) => {
    for (const w of field.words) best = Math.min(best, typos(word, w) * TYPO_COST + i);
  });
  return best;
};

function rankAll<T>(query: string, items: T[], entryOf: (item: T) => SearchEntry) {
  const parts = words(normalize(query));
  const entries = items.map(entryOf);
  const ranks = items.map(() => 0);
  for (const part of parts) {
    let row = entries.map((entry) => exactRank(part, entry));
    // Typos are forgiven only for a word that matches nothing as typed,
    // so "сырный" doesn't also bring every "сытный" dish.
    if (row.every((rank) => rank === Infinity)) row = entries.map((entry) => fuzzyRank(part, entry));
    row.forEach((rank, i) => (ranks[i] += rank));
  }
  return items
    .map((item, order) => ({ item, order, rank: parts.length ? ranks[order] : Infinity }))
    .filter((row) => row.rank !== Infinity)
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((row) => row.item);
}

/**
 * Ranks items for a query. Returns the matching ids, best first (ties keep menu order).
 * If the query looks like it was typed in the English layout, the Russian reading is tried too.
 */
export function searchRanked<T>(query: string, items: T[], entryOf: (item: T) => SearchEntry) {
  const run = (q: string) => rankAll(q, items, entryOf);
  const direct = run(query);
  // On the English site Latin letters are real words: re-read them only when nothing matched.
  if (direct.length && currentLanguage() === "en") return direct;
  const converted = fromEnglishLayout(normalize(query));
  if (!converted) return direct;
  const russian = run(converted);
  return russian.length > direct.length ? russian : direct;
}
