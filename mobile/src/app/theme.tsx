import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { space, themeIds, themes, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { Choice, T, tap } from "@/ui/kit";
import { t as tr, useLanguage } from "@/state/language";

// Three themes in one row (the «Лён» theme was removed).
const english = { rushnik: "Rushnyk", gzhel: "Gzhel", khokhloma: "Khokhloma" } as const;

/** Theme picker: a bottom sheet as tall as its content (plus the bottom safe area), like the filter sheet. */
export default function ThemePicker() {
  useLanguage();
  const { id, setTheme, theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={tr("Закрыть", "Close")} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, {
          backgroundColor: theme.surface, paddingBottom: Math.max(insets.bottom, space[4]),
          transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }],
        }]}
      >
        <View style={styles.head}>
          <T weight="bold" size={22} accessibilityRole="header" style={{ flex: 1 }}>{tr("Оформление приложения", "App theme")}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={tr("Закрыть", "Close")} hitSlop={6}
            onPress={() => { tap(); close(); }} style={[styles.close, { backgroundColor: theme.surfaceSunken }]}>
            <Icon name="close" size={20} color={theme.inkMuted} />
          </Pressable>
        </View>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {themeIds.map(themeId => {
            const t = themes[themeId];
            return (
              <Choice key={themeId} label={tr(t.name, english[themeId])} selected={themeId === id} style={styles.cell} onPress={() => { setTheme(themeId); close(); }}>
                <View style={[styles.preview, { backgroundColor: t.bg, borderColor: t.line }]}>
                  <View style={[styles.dot, { backgroundColor: t.ornament1 }]} />
                  <View style={[styles.dot, { backgroundColor: t.ornament2 }]} />
                  <View style={[styles.dot, { backgroundColor: t.brand }]} />
                </View>
                <T weight="semibold" size={16} style={{ marginTop: space[2] }}>{tr(t.name, english[themeId])}</T>
              </Choice>
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  head: { flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[5], paddingTop: space[5], paddingBottom: space[3] },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  grid: { flexDirection: "row", gap: space[2], paddingHorizontal: space[4] },
  cell: { flex: 1 },
  preview: { height: 56, borderRadius: 10, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  dot: { width: 18, height: 18, borderRadius: 9 },
});
