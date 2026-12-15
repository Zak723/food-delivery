import type { Menu, Product, Variant } from "@/lib/types";

/**
 * Dietary filter prototype. The menu has no confirmed dietary tags yet, so dishes are
 * labelled automatically from the dish name, variant name, typical ingredients and the
 * editorial allergen estimate. Allergen-based labels (lactose, gluten) are preliminary
 * until the cook confirms the recipes.
 */
export type DietId = "protein" | "vegetarian" | "lenten" | "lactose-free" | "gluten-free";

export const diets: readonly {
  id: DietId;
  name: string;
  hint: string;
  en: { name: string; hint: string };
  preliminary?: boolean;
}[] = [
  { id: "protein", name: "Протеин+", hint: "Мясо, птица, рыба, бобовые или творог в основе", en: { name: "Protein+", hint: "Based on meat, poultry, fish, pulses or curd cheese" } },
  { id: "vegetarian", name: "Вегетарианское", hint: "Без мяса и рыбы", en: { name: "Vegetarian", hint: "No meat or fish" } },
  { id: "lenten", name: "Постное", hint: "Без продуктов животного происхождения", en: { name: "Lenten (plant-based)", hint: "No animal products" } },
  { id: "lactose-free", name: "Без лактозы", hint: "Без молока и молочных продуктов", en: { name: "Lactose-free", hint: "No milk or dairy products" }, preliminary: true },
  { id: "gluten-free", name: "Без глютена", hint: "Без пшеницы, ржи и ячменя", en: { name: "Gluten-free", hint: "No wheat, rye or barley" }, preliminary: true },
];

// Stems match at a word start; "\b" in a stem marks a word end (JS \b does not work for Cyrillic).
const words = (...stems: string[]) =>
  new RegExp(`(?:^|[^а-я])(?:${stems.join("|").replaceAll("\\b", "(?![а-я])")})`);

// Whole pieces of meat or poultry: count as the protein base of a dish.
const MEAT_MAIN = words(
  "мяс(?!н)", "мясн(?:ой|ая|ое|ые) (?:фарш|котлет)", "говяд", "свин", "баран", "телят",
  "кур(?:иц|ин|оч)", "цыпл", "утк", "утин", "гус(?:ь|я|ин)", "кролик", "индей",
  "фарш", "фрикадел", "тефтел", "котлет", "печен(?:ь|и|ью|оч)\\b", "печеночн", "сердечк",
  "бефстроган", "гуляш", "кюфт", "наггетс", "бургер",
);
// Any other animal flesh: makes a dish non-vegetarian but is not its protein base.
const MEAT_OTHER = words(
  "бекон", "ветчин", "колбас(?!а сладк)", "колбаск", "сосиск", "сардельк", "сало\\b", "хамон",
  "панчетт", "пепперони", "бульон(?! овощн)", "мясн", "холодец", "окрошк", "желатин",
);
const FISH = words(
  "рыб", "лосос", "семг", "форел", "тунец", "тунц", "сельд", "селедк", "анчоус", "шпрот",
  "хек", "ципур", "сибас", "треск", "минта", "скумбр", "икра (?:красн|черн)", "уха\\b",
  "форшмак", "кревет", "кальмар", "краб", "мидии", "морепродукт",
);
const LEGUMES = words("фасол", "чечевиц", "нут\\b", "нута", "горох", "горош(?!ек)", "лобио", "хумус", "тофу");
const CURD = words("творог", "творож", "сырник");
const EGG_MAIN = words("яйц", "яйко", "яичн", "омлет");
const DAIRY = words(
  "молок", "молоч", "сливк", "сливочн", "сыр", "творог", "творож", "сметан", "кефир", "ряженк",
  "йогурт", "моцарел", "пармезан", "пекорин", "фета", "халлуми", "маскарпон", "рикотт", "брынз",
  "сгущ", "масло сливочн", "сливочное масло", "ватрушк", "сочник", "хачапури",
);
const EGGS = words("яйц", "яйко", "яичн", "майонез", "меренг", "безе", "савоярди", "омлет");
const HONEY = words("мед\\b", "меда\\b", "медом", "медов");
const GLUTEN = words(
  "мук", "тест", "хлеб", "батон", "лаваш", "лапш", "макарон", "спагетт", "паст[аыу]\\b(?! из каб)",
  "вермишел", "ризони", "лазань", "булгур", "кускус", "манн", "манк", "пшенич", "перлов", "ячмен",
  "рж", "сухар", "гренк", "крутон", "кростин", "панир", "печенье", "печенья", "бублик", "булоч",
  "блин", "оладь", "пельмен", "вареник", "хинкал", "пицц", "пирог", "пирож", "кекс", "торт",
  "вафл", "фило", "слоен", "кальцоне", "фокачч", "чебурек", "беляш", "самс", "эчпочмак", "курник",
  "кулебяк", "расстега", "лахмаджун", "киш\\b", "плюшк", "пампушк", "штрудел", "штоллен",
  "синнабон", "пахлав", "маффин", "брауни", "шарлотк", "манник", "клецк", "зраз", "шницел",
  "наггетс", "бургер", "квас", "соев", "сейтан", "клафути", "басбус", "маамул", "панфорте",
  "галет", "тарт",
);

const normalizeText = (text: string) => text.toLocaleLowerCase("ru").replaceAll("ё", "е");

interface Facts {
  meatMain: boolean;
  meatAny: boolean;
  fish: boolean;
  dairy: boolean;
  eggs: boolean;
  honey: boolean;
  gluten: boolean;
  proteinBase: boolean;
}

// Composition unknown: matches no filter rather than guessing from the name alone.
const UNKNOWN: Facts = {
  meatMain: false, meatAny: true, fish: true, dairy: true, eggs: true, honey: true, gluten: true, proteinBase: false,
};

function variantFacts(product: Product, variant: Variant): Facts {
  // Variant names of multi-variant dishes describe the filling ("Творог", "Мясо"), so they are enough.
  if (!product.ingredient_estimate?.items.length && product.variants.length < 2) return UNKNOWN;
  const text = " " + normalizeText([
    product.name,
    product.variants.length > 1 ? variant.name : "",
    ...(product.ingredient_estimate?.items || []),
  ].join(" ; ")) + " ";
  // Vegetables and desserts named after meat dishes.
  const imitation = /шницель из баклажан|сладкая колбаса|закуска к шашлыку/.test(text);
  const allergens = new Set(variant.allergen_estimate?.items.map((item) => item.allergen_id) || []);
  const meatMain = !imitation && MEAT_MAIN.test(text);
  const meatAny = meatMain || (!imitation && MEAT_OTHER.test(text));
  const fish = FISH.test(text) || allergens.has("fish") || allergens.has("crustaceans") || allergens.has("molluscs");
  const dessert = product.category_ids.includes("desserts");
  return {
    meatMain,
    meatAny,
    fish,
    dairy: allergens.has("milk") || DAIRY.test(text),
    eggs: allergens.has("eggs") || EGGS.test(text),
    honey: HONEY.test(text),
    gluten: allergens.has("gluten") || GLUTEN.test(text),
    proteinBase: !dessert && (meatMain || fish || LEGUMES.test(text.replaceAll("стручковая фасоль", "")) || CURD.test(text)
      || EGG_MAIN.test(normalizeText(product.name + " " + variant.name))),
  };
}

function fits(facts: Facts, diet: DietId) {
  switch (diet) {
    case "protein": return facts.proteinBase;
    case "vegetarian": return !facts.meatAny && !facts.fish;
    case "lenten": return !facts.meatAny && !facts.fish && !facts.dairy && !facts.eggs && !facts.honey;
    case "lactose-free": return !facts.dairy;
    case "gluten-free": return !facts.gluten;
  }
}

/** For every product, the diets that at least one of its variants fits. */
export function dietIndex(menu: Menu | null) {
  const index = new Map<string, { variants: Map<string, Set<DietId>> }>();
  for (const product of menu?.products || []) {
    const variants = new Map<string, Set<DietId>>();
    for (const variant of product.variants) {
      const facts = variantFacts(product, variant);
      variants.set(variant.id, new Set(diets.map((d) => d.id).filter((id) => fits(facts, id))));
    }
    index.set(product.id, { variants });
  }
  return index;
}

/** Variant ids of a product that fit every selected diet (all ids when nothing is selected). */
export function fittingVariants(
  index: ReturnType<typeof dietIndex>,
  product: Product,
  selected: ReadonlySet<DietId>,
) {
  const entry = index.get(product.id);
  return product.variants
    .filter((variant) => {
      const tags = entry?.variants.get(variant.id);
      return [...selected].every((id) => tags?.has(id));
    })
    .map((variant) => variant.id);
}
