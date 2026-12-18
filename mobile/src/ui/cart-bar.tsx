import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moneyLabel, pluralDishes } from "@/lib/format";
import { t, useLanguage } from "@/state/language";
import { useBasket } from "@/state/basket";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "./icon";
import { T, tap } from "./kit";

/** Floats over the menu while the basket has dishes, like the site's "Посмотреть заказ". */
export function CartBar() {
  useLanguage();
  const { theme } = useTheme();
  const basket = useBasket();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  if (!basket.quantity && !basket.canUndo) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, space[3]) }]}>
      {basket.quantity ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${t("Корзина", "Basket")}: ${pluralDishes(basket.quantity)}, ${moneyLabel(basket.subtotal)}`}
          onPress={() => { tap(); router.push("/cart"); }}
          style={({ pressed }) => [styles.bar, { backgroundColor: theme.brand, opacity: pressed ? 0.9 : 1 }]}
        >
          <View style={styles.count}><T weight="bold" size={14} style={{ color: theme.brand }}>{basket.quantity}</T></View>
          <T weight="semibold" size={17} style={{ color: "#fff", flex: 1 }}>{t("Посмотреть заказ", "View order")}</T>
          <T weight="bold" size={17} style={{ color: "#fff" }}>{moneyLabel(basket.subtotal)}</T>
          <Icon name="basket" color="#fff" size={22} />
        </Pressable>
      ) : (
        <View style={[styles.bar, { backgroundColor: theme.ink }]}>
          <T size={16} style={{ color: theme.bg }}>{t("Корзина очищена", "Basket cleared")} ·</T>
          <Pressable accessibilityRole="button" onPress={() => { tap(); basket.undoClear(); }} hitSlop={10} style={{ flex: 1 }}>
            <T weight="semibold" size={16} style={{ color: theme.bg, fontFamily: font.bold, textDecorationLine: "underline" }}>{t("Вернуть", "Undo")}</T>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space[4] },
  bar: {
    minHeight: 58, borderRadius: radius.pill, flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4],
    shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  count: { minWidth: 28, height: 28, borderRadius: 14, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
});
