import { Linking, ScrollView, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { orderNumber } from "@shared/order-number";
import { moneyLabel, portionLabel, variantName } from "@/lib/format";
import { dishName, locale, t, timeNoteLabel, useLanguage, word } from "@/state/language";
import { getReceipt } from "@/state/receipt";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { Button, T } from "@/ui/kit";
import { StitchBorder } from "@/ui/ornament";

export default function Success() {
  useLanguage();
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const receipt = getReceipt();
  if (!receipt) return <Redirect href="/" />;
  const { order } = receipt;
  const number = orderNumber(receipt.id);
  const day = new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(order.delivery_date + "T12:00:00Z"));
  const payment = order.payment === "cash" ? t("Наличные курьеру", "Cash to the courier") : t("Револют · @innav97", "Revolut · @innav97");
  const lines = order.items.map(item => {
    const variant = variantName(item.variant_name);
    return `${dishName(item.product_id, item.product_name)}${variant ? ` (${variant})` : ""} × ${item.quantity} — ${moneyLabel(item.price_minor * item.quantity)}`
      + (item.notes ? `\n  ${t("Пожелания к блюду", "Dish requests")}: ${item.notes}` : "");
  });
  const details: [string, string][] = [
    [t("Имя", "Name"), order.customer.name || t("Не указано", "Not specified")],
    [t("Контакт", "Contact"), order.customer.contact.value],
    [t("Куда доставить", "Delivery address"), order.address],
    [t("Когда доставить", "Delivery day"), `${day}. ${timeNoteLabel(order.delivery_time_note)}`],
    [t("Способ оплаты", "Payment method"), payment],
    ...(order.wishes ? [[t("Пожелания", "Requests"), order.wishes] as [string, string]] : []),
  ];
  const shareText = [
    `${t("Заказ №", "Order No.")} ${number}`, "", ...lines, "",
    `${t("Доставка", "Delivery")}: ${moneyLabel(order.delivery_fee_minor)}`, `${t("Итого", "Total")}: ${moneyLabel(order.total_minor)}`, "",
    ...details.map(([k, v]) => `${k}: ${v}`),
  ].join("\n");

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + space[6], paddingHorizontal: space[5], paddingBottom: space[5], gap: space[4] }}>
        <View style={{ alignItems: "center", gap: space[3] }}>
          <View style={[styles.check, { backgroundColor: theme.successSoft }]}><Icon name="check" color={theme.success} size={40} strokeWidth={2.5} /></View>
          <T size={30} style={{ fontFamily: font.script, color: theme.brand, lineHeight: 46 }}>{t("Спасибо!", "Thank you!")}</T>
          <T weight="semibold" size={20} style={{ textAlign: "center" }}>{t("Заказ отправлен", "Order sent")} · №{number}</T>
          <T muted style={{ textAlign: "center" }}>
            {t(`Доставим ${day}, во второй половине дня. Повар свяжется с вами, чтобы согласовать время.`,
              `We will deliver on ${day}, in the afternoon or evening. The cook will contact you to agree the time.`)}
          </T>
          {receipt.duplicate ? (
            <View style={[styles.notice, { backgroundColor: theme.brandSoft }]}>
              <T size={14} style={{ color: theme.brandSoftInk }}>{t("Такой заказ уже был отправлен. Показываем его детали — повторно отправлять не стали.", "This order was already sent. Here are its details; it was not sent again.")}</T>
            </View>
          ) : null}
          <StitchBorder width={Math.min(width - space[5] * 2, 280)} />
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          {order.items.map((item, i) => {
            const variant = variantName(item.variant_name);
            return (
              <View key={i} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <T weight="medium">{dishName(item.product_id, item.product_name)} × {item.quantity}</T>
                  <T muted size={13}>{variant ? `${variant} · ` : ""}{portionLabel(item.portion)}</T>
                  {item.notes ? <T muted size={13}>{t("Пожелания к блюду", "Dish requests")}: {item.notes}</T> : null}
                </View>
                <T>{moneyLabel(item.price_minor * item.quantity)}</T>
              </View>
            );
          })}
          <View style={[styles.row, styles.divider, { borderTopColor: theme.line }]}>
            <T muted>{t("Доставка", "Delivery")} · {word(order.city)}</T><T muted>{moneyLabel(order.delivery_fee_minor)}</T>
          </View>
          <View style={styles.row}><T weight="bold" size={18}>{t("Итого", "Total")}</T><T weight="bold" size={18}>{moneyLabel(order.total_minor)}</T></View>
        </View>

        <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
          <T weight="semibold" size={17}>{t("Доставка и оплата", "Delivery and payment")}</T>
          {details.map(([label, value]) => (
            <View key={label}><T muted size={13}>{label}</T><T>{value}</T></View>
          ))}
        </View>

        {receipt.trackingUrl ? (
          <View style={{ gap: space[2] }}>
            <Button label={t("Отслеживать в Telegram", "Track in Telegram")} icon="send" onPress={() => Linking.openURL(receipt.trackingUrl!)} />
            <T muted size={13} style={{ textAlign: "center" }}>{t("Откройте бота и нажмите «Запустить», чтобы получать статусы заказа.", "Open the bot and tap “Start” to get order status updates.")}</T>
          </View>
        ) : null}
        <Button label={t("Поделиться", "Share")} variant="outline" onPress={() => Share.share({ title: `${t("Заказ №", "Order No.")} ${number}`, message: shareText }).catch(() => {})} />
        <Button label={t("К меню", "Back to menu")} variant="ghost" onPress={() => router.dismissAll()} />
        <View style={{ height: insets.bottom }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  check: { width: 80, height: 80, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  notice: { borderRadius: radius.md, padding: space[3] },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space[4], gap: space[3] },
  row: { flexDirection: "row", justifyContent: "space-between", gap: space[3] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space[3] },
});
