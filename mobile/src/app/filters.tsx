import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pluralDishes } from "@/lib/format";
import { diets } from "@/lib/shared";
import { t, useLanguage } from "@/state/language";
import { useFilters } from "@/state/filters";
import { useMenu } from "@/state/menu";
import { radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { Button, T, tap } from "@/ui/kit";

/** Same options and rules as the site's «Фильтры» sheet; filters apply immediately. */
export default function Filters() {
  useLanguage();
  const { theme } = useTheme();
  const { state } = useMenu();
  const filters = useFilters();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const total = state.status === "ready" ? state.menu.products.length : 0;
  const count = filters.fitting ? filters.fitting.size : total;
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ padding: space[4], gap: space[2] }}>
        {diets.map(diet => {
          const on = filters.selected.has(diet.id);
          const name = t(diet.name, diet.en.name), hint = t(diet.hint, diet.en.hint);
          return (
            <Pressable
              key={diet.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
              accessibilityLabel={name} accessibilityHint={hint}
              onPress={() => { tap(); filters.toggle(diet.id); }}
              style={({ pressed }) => [styles.option, {
                backgroundColor: on ? theme.selectSoft : theme.surface, borderColor: on ? theme.select : theme.line, opacity: pressed ? 0.85 : 1,
              }]}
            >
              <View style={[styles.check, { borderColor: on ? theme.select : theme.lineStrong, backgroundColor: on ? theme.select : "transparent" }]}>
                {on ? <Icon name="check" size={16} strokeWidth={3} color={theme.dark ? theme.bg : "#fff"} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], flexWrap: "wrap" }}>
                  <T weight="semibold" size={17}>{name}</T>
                  {diet.preliminary ? (
                    <View style={[styles.tag, { backgroundColor: theme.brandSoft }]}>
                      <T size={12} weight="medium" style={{ color: theme.brandSoftInk, lineHeight: 16 }}>{t("предварительно", "preliminary")}</T>
                    </View>
                  ) : null}
                </View>
                <T muted size={14}>{hint}</T>
              </View>
            </Pressable>
          );
        })}
        <T muted size={13} style={{ marginTop: space[2] }}>
          {t("Отметки подобраны по типичному составу блюд. «Без лактозы» и «без глютена» ещё уточняются у повара: при аллергии спросите при заказе.",
            "Labels are based on the typical ingredients of each dish. “Lactose-free” and “Gluten-free” are still being confirmed with the cook: if you have an allergy, ask when ordering.")}
        </T>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, space[3]), borderTopColor: theme.line }]}>
        {filters.selected.size ? <Button label={t("Сбросить", "Reset")} variant="outline" onPress={filters.reset} /> : null}
        <Button style={{ flex: 1 }} disabled={!count} label={count ? `${t("Показать", "Show")} ${pluralDishes(count)}` : t("Нет подходящих блюд", "No matching dishes")} onPress={() => router.back()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: "row", alignItems: "center", gap: space[3], padding: space[3], borderRadius: radius.lg, borderWidth: 1.5 },
  check: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  tag: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  bottom: { flexDirection: "row", gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth },
});
