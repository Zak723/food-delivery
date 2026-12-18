import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pluralDishes } from "@/lib/format";
import { diets } from "@/lib/shared";
import { useFilters } from "@/state/filters";
import { t, useLanguage } from "@/state/language";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { T, tap } from "@/ui/kit";

/**
 * «Подобрать блюда»: the same bottom sheet as on the site's phone layout (assets/components/diet-filter.tsx):
 * title with (i) note, close button, plain checkbox rows, «Сбросить» and «Показать N блюд». Filters apply immediately.
 */
export default function Filters() {
  useLanguage();
  const { theme } = useTheme();
  const { state } = useMenu();
  const filters = useFilters();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [noteOpen, setNoteOpen] = useState(false);
  const total = state.status === "ready" ? state.menu.products.length : 0;
  const count = filters.fitting ? filters.fitting.size : total;
  const selected = filters.selected.size;

  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [slide]);
  const closing = useRef(false);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => router.back());
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay, opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t("Закрыть фильтры", "Close filters")} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, {
          backgroundColor: theme.surface, maxHeight: height - insets.top - space[6],
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
        }]}
      >
        <View style={styles.head}>
          <T weight="bold" size={22} accessibilityRole="header">{t("Подобрать блюда", "Find dishes")}</T>
          <Pressable
            accessibilityRole="button" accessibilityLabel={t("Как подобраны отметки", "How dishes are labelled")}
            accessibilityState={{ expanded: noteOpen }} hitSlop={10}
            onPress={() => { tap(); setNoteOpen(o => !o); }}
          >
            <Icon name="info" size={20} color={noteOpen ? theme.ink : theme.inkMuted} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel={t("Закрыть фильтры", "Close filters")} hitSlop={6}
            onPress={() => { tap(); close(); }} style={[styles.close, { backgroundColor: theme.surfaceSunken }]}>
            <Icon name="close" size={20} color={theme.inkMuted} />
          </Pressable>
        </View>
        {noteOpen ? (
          <View style={[styles.note, { backgroundColor: theme.surfaceSunken }]} accessibilityRole="text">
            <T size={13} muted>
              {t("Отметки подобраны по типичному составу блюд. «Без лактозы» и «без глютена» ещё уточняются у повара: при аллергии спросите при заказе.",
                "Labels are based on the typical ingredients of each dish. “Lactose-free” and “Gluten-free” are still being confirmed with the cook: if you have an allergy, ask when ordering.")}
            </T>
          </View>
        ) : null}

        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space[3], paddingBottom: space[2] }}>
          {diets.map(diet => {
            const on = filters.selected.has(diet.id);
            const name = t(diet.name, diet.en.name), hint = t(diet.hint, diet.en.hint);
            return (
              <Pressable
                key={diet.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                accessibilityLabel={name} accessibilityHint={hint}
                onPress={() => { tap(); filters.toggle(diet.id); }}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: theme.surfaceSunken }]}
              >
                <View style={[styles.check, { borderColor: on ? theme.brand : theme.lineStrong, backgroundColor: on ? theme.brand : theme.surface }]}>
                  {on ? <Icon name="check" size={14} strokeWidth={3} color={theme.onHero} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.nameRow}>
                    <T weight="semibold" size={15} style={{ lineHeight: 22 }}>{name}</T>
                    {diet.preliminary ? (
                      <View style={[styles.tag, { backgroundColor: theme.warningSoft }]}>
                        <T size={12} weight="medium" style={{ color: theme.warningSoftInk, lineHeight: 18 }}>{t("предварительно", "preliminary")}</T>
                      </View>
                    ) : null}
                  </View>
                  <T muted size={13} style={{ lineHeight: 18 }}>{hint}</T>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space[3]), borderTopColor: theme.line }]}>
          <Pressable
            accessibilityRole="button" accessibilityState={{ disabled: !selected }} disabled={!selected}
            onPress={() => { tap(); filters.reset(); }}
            style={({ pressed }) => [styles.reset, { borderColor: theme.lineStrong, backgroundColor: theme.surface, opacity: !selected ? 0.5 : 1, transform: [{ scale: pressed && selected ? 0.97 : 1 }] }]}
          >
            <T weight="semibold" size={17} muted={!selected}>{t("Сбросить", "Reset")}</T>
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityState={{ disabled: !count }} disabled={!count}
            onPress={() => { tap(); close(); }}
            style={({ pressed }) => [styles.show, { backgroundColor: theme.brandStrong, opacity: !count ? 0.5 : 1, transform: [{ scale: pressed && count ? 0.97 : 1 }] }]}
          >
            <T size={17} style={{ color: "#ffffff", fontFamily: font.semibold }} numberOfLines={1}>
              {count ? `${t("Показать", "Show")} ${pluralDishes(count)}` : t("Нет подходящих блюд", "No matching dishes")}
            </T>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 16,
  },
  head: { flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[5], paddingTop: space[5], paddingBottom: space[3] },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  note: { marginHorizontal: space[5], marginBottom: space[3], padding: space[3], borderRadius: radius.md },
  option: { flexDirection: "row", alignItems: "flex-start", gap: space[3], minHeight: 56, paddingVertical: 10, paddingLeft: space[2], paddingRight: space[3], borderRadius: radius.md },
  check: { width: 20, height: 20, marginTop: 1, borderRadius: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[2], rowGap: 2 },
  tag: { borderRadius: radius.sm, paddingHorizontal: 6 },
  footer: { flexDirection: "row", gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth },
  reset: { minHeight: 54, paddingHorizontal: space[5], borderRadius: radius.pill, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  show: { flex: 1, minHeight: 54, paddingHorizontal: space[4], borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});
