import { View } from "react-native";
import { amountRange, basketMeasures } from "@shared/measures";
import type { BasketItem } from "@/lib/types";
import { t } from "@/state/language";
import { space } from "@/state/theme";
import { T } from "./kit";

/** «Суммарный вес / объём / штучные блюда», as in the site's basket. */
export function Measures({ items }: { items: BasketItem[] }) {
  const { sums, incomplete } = basketMeasures(items);
  const rows = ([
    ["g", t("Суммарный вес", "Total weight")],
    ["ml", t("Суммарный объём", "Total volume")],
    ["piece", t("Штучные блюда", "Items by the piece")],
  ] as const).filter(([unit]) => sums[unit].max > 0);
  if (!rows.length) return null;
  return (
    <View style={{ gap: space[1] }}>
      {rows.map(([unit, label]) => (
        <View key={unit} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <T muted size={14}>{label}</T>
          <T muted size={14}>{amountRange(sums[unit].min, sums[unit].max, unit)}</T>
        </View>
      ))}
      <T muted size={12}>
        {incomplete
          ? t("Суммы рассчитаны по известной фасовке. У части блюд вес или объём не указан.", "Totals use the known portion sizes. Some dishes have no weight or volume listed.")
          : t("Вес и объём рассчитаны по указанной в меню фасовке.", "Weight and volume are calculated from the portion sizes in the menu.")}
      </T>
    </View>
  );
}
