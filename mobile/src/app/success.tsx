import { Linking, StyleSheet, View, useWindowDimensions } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moneyLabel } from "@/lib/format";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { Button, T } from "@/ui/kit";
import { StitchBorder } from "@/ui/ornament";

export default function Success() {
  const { id, tracking, total, date } = useLocalSearchParams<{ id: string; tracking?: string; total?: string; date?: string }>();
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const day = date ? new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z")) : "";
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg, paddingTop: insets.top + space[7], paddingBottom: insets.bottom + space[4] }]}>
      <View style={{ alignItems: "center", gap: space[4], flex: 1 }}>
        <View style={[styles.check, { backgroundColor: theme.successSoft }]}><Icon name="check" color={theme.success} size={40} strokeWidth={2.5} /></View>
        <T size={30} style={{ fontFamily: font.script, color: theme.brand, lineHeight: 46 }}>Спасибо!</T>
        <T weight="semibold" size={20} style={{ textAlign: "center" }}>Заказ отправлен на кухню</T>
        <T muted style={{ textAlign: "center" }}>
          {day ? `Доставим ${day}, во второй половине дня. ` : ""}Повар свяжется с вами, чтобы согласовать время.
        </T>
        {total ? <T weight="bold" size={18}>Итого {moneyLabel(Number(total))}</T> : null}
        <T muted size={13}>Номер заказа: {String(id).slice(0, 8)}</T>
        <StitchBorder width={Math.min(width - space[6] * 2, 280)} />
      </View>
      <View style={{ gap: space[3] }}>
        {tracking ? <Button label="Следить за заказом в Telegram" icon="send" onPress={() => Linking.openURL(tracking)} /> : null}
        <Button label="Вернуться в меню" variant={tracking ? "outline" : "brand"} onPress={() => router.dismissAll()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingHorizontal: space[5] },
  check: { width: 80, height: 80, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});
