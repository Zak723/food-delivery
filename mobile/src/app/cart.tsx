import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moneyLabel, portionLabel } from "@/lib/format";
import { itemKey, useBasket } from "@/state/basket";
import { useMenu } from "@/state/menu";
import { radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { CartNotes } from "@/ui/cart-notes";
import { Button, Stepper, T, tap } from "@/ui/kit";

export default function Cart() {
  const { theme } = useTheme();
  const basket = useBasket();
  const { state } = useMenu();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const zones = state.status === "ready" ? state.menu.service.delivery_zones : [];
  const fees = [...new Set(zones.map(z => z.fee_minor))].sort((a, b) => a - b);

  if (!basket.items.length) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.bg }]}>
        <Icon name="basket" color={theme.inkMuted} size={40} strokeWidth={1.5} />
        <T weight="semibold" size={20}>В корзине пока пусто</T>
        <Button label="Выбрать блюда" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Stack.Screen options={{
        headerRight: () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Очистить корзину" hitSlop={10}
            onPress={() => { tap(); basket.clear(); router.back(); }}>
            <Icon name="trash" color={theme.inkMuted} size={22} />
          </Pressable>
        ),
      }} />
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: space[4], paddingBottom: 120 + insets.bottom, gap: space[3] }}>
        {basket.items.map(item => {
          const key = itemKey(item);
          return (
            <View key={key} style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.line }]}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight="semibold" size={16}>{item.product_name}</T>
                  <T muted size={14}>{item.variant_name !== "Порция" ? `${item.variant_name} · ` : ""}{portionLabel(item.portion)}</T>
                  <T weight="bold" size={16} style={{ marginTop: space[1] }}>{moneyLabel(item.price_minor * item.quantity)}</T>
                </View>
                <Stepper value={item.quantity} label={item.product_name} onChange={d => basket.change(key, d)} />
              </View>
              <CartNotes item={item} onSave={notes => basket.setNotes(key, notes)} />
            </View>
          );
        })}
        <View style={[styles.summary, { borderTopColor: theme.line }]}>
          <View style={styles.line}><T muted>Блюда</T><T weight="semibold">{moneyLabel(basket.subtotal)}</T></View>
          <View style={styles.line}>
            <T muted>Доставка</T>
            <T muted>{fees.length ? fees.map(moneyLabel).join(" или ") : "—"}</T>
          </View>
          <T muted size={13}>Стоимость доставки зависит от города, её посчитаем на следующем шаге.</T>
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, space[3]), backgroundColor: theme.bg }]}>
        <Button label="Оформить заказ" onPress={() => router.push("/checkout")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: space[4], padding: space[5] },
  row: { padding: space[4], borderRadius: radius.lg, borderWidth: 1 },
  rowTop: { flexDirection: "row", alignItems: "center", gap: space[3] },
  summary: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space[4], marginTop: space[2], gap: space[2] },
  line: { flexDirection: "row", justifyContent: "space-between" },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space[4], paddingTop: space[3] },
});
