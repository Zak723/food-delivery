import { useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputProps } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moneyLabel } from "@/lib/format";
import { sendOrder, type CheckoutRequest } from "@/lib/order";
import { deliveryDays, deliveryTimeNote, hasAddressDetails, parseCustomerContact, resolveZone } from "@/lib/shared";
import { useBasket } from "@/state/basket";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { Button, Choice, SectionTitle, T } from "@/ui/kit";

function Field({ label, error, ...input }: TextInputProps & { label: string; error?: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T weight="medium" size={15}>{label}</T>
      <TextInput
        placeholderTextColor={theme.inkMuted} accessibilityLabel={label}
        {...input}
        style={[styles.input, {
          color: theme.ink, fontFamily: font.regular, backgroundColor: theme.surface,
          borderColor: error ? theme.danger : theme.line,
        }, input.multiline && { minHeight: 88, textAlignVertical: "top", paddingTop: 12 }]}
      />
      {error ? <T size={14} style={{ color: theme.danger }} >{error}</T> : null}
    </View>
  );
}

export default function Checkout() {
  const { theme } = useTheme();
  const { state } = useMenu();
  const basket = useBasket();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const zones = state.status === "ready" ? state.menu.service.delivery_zones : [];
  const days = useMemo(() => deliveryDays(), []);

  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  const [payment, setPayment] = useState<"" | "revolut" | "cash">("");
  const [wishes, setWishes] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const zone = resolveZone(address, zones);
  const parsedContact = parseCustomerContact(contact);
  const errors = {
    contact: !contact.trim() ? "Укажите телефон или Telegram для связи."
      : !parsedContact ? "Введите номер с кодом страны или имя в Telegram, например username." : "",
    address: !address.trim() ? "Укажите адрес доставки."
      : !zone ? "Укажите населённый пункт или ближайший город: Никосия, Ларнака, Лимассол или Пафос."
      : !hasAddressDetails(address) ? "Добавьте улицу, дом и при необходимости квартиру." : "",
    date: days.some(d => d.value === date) ? "" : "Выберите день доставки.",
    payment: payment ? "" : "Выберите способ оплаты.",
  };
  const valid = Object.values(errors).every(e => !e);
  const total = zone ? basket.subtotal + zone.fee_minor : null;

  async function submit() {
    setAttempted(true);
    setSendError("");
    if (!valid || !zone || !parsedContact || !payment || sending) {
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const request: CheckoutRequest = {
      customer: { name: name.trim(), contact: parsedContact },
      items: basket.items.map(item => ({ ...item })),
      address: address.trim(), city: zone.city, delivery_date: date, delivery_time_note: deliveryTimeNote,
      courier_instructions: "", payment, wishes: wishes.trim(),
      subtotal_minor: basket.subtotal, delivery_fee_minor: zone.fee_minor, total_minor: basket.subtotal + zone.fee_minor, currency: "EUR",
    };
    setSending(true);
    try {
      const result = await sendOrder(request);
      basket.completeOrder();
      router.dismissAll();
      router.push({ pathname: "/success", params: { id: result.id, tracking: result.trackingUrl ?? "", total: String(request.total_minor), date } });
    } catch (error) {
      setSendError(error instanceof Error ? error.message : "Не удалось отправить заказ.");
    } finally {
      setSending(false);
    }
  }

  const show = (key: keyof typeof errors) => (attempted ? errors[key] : "");
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: space[4], gap: space[5], paddingBottom: space[7] + insets.bottom }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: space[4] }}>
          <Field label="Имя" value={name} onChangeText={setName} placeholder="Как к вам обращаться" autoComplete="name" textContentType="name" maxLength={80} />
          <Field label="Телефон или Telegram" value={contact} onChangeText={setContact} placeholder="+357 99 123456 или @username"
            autoComplete="tel" textContentType="telephoneNumber" autoCapitalize="none" autoCorrect={false} error={show("contact")} maxLength={100} />
          <Field label="Адрес доставки" value={address} onChangeText={setAddress} placeholder="Лимассол, ул. Макариу 12, кв. 4"
            autoComplete="street-address" textContentType="fullStreetAddress" error={show("address")} maxLength={500} />
          {zone ? (
            <T size={14} style={{ color: theme.success, marginTop: -space[2] }}>Зона доставки: {zone.city} · {moneyLabel(zone.fee_minor)}</T>
          ) : null}
        </View>

        <View>
          <SectionTitle>День доставки</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }} accessibilityRole="radiogroup">
            {days.map(day => (
              <Choice key={day.value} selected={day.value === date} onPress={() => setDate(day.value)} label={day.label} style={styles.day}>
                <T muted size={13} style={{ textAlign: "center" }}>{day.weekday}</T>
                <T weight="bold" size={22} style={{ textAlign: "center" }}>{day.number}</T>
                <T muted size={13} style={{ textAlign: "center" }}>{day.month}</T>
              </Choice>
            ))}
          </ScrollView>
          <T muted size={14} style={{ marginTop: space[2] }}>{deliveryTimeNote}.</T>
          {show("date") ? <T size={14} style={{ color: theme.danger, marginTop: 4 }}>{errors.date}</T> : null}
        </View>

        <View accessibilityRole="radiogroup">
          <SectionTitle>Оплата при получении</SectionTitle>
          <View style={{ gap: space[2] }}>
            <Choice selected={payment === "revolut"} onPress={() => setPayment("revolut")} label="Револют">
              <T weight="semibold">Револют <T muted>· @innav97</T></T>
            </Choice>
            <Choice selected={payment === "cash"} onPress={() => setPayment("cash")} label="Наличные курьеру">
              <T weight="semibold">Наличные курьеру</T>
            </Choice>
          </View>
          {show("payment") ? <T size={14} style={{ color: theme.danger, marginTop: 4 }}>{errors.payment}</T> : null}
        </View>

        <Field label="Пожелания к заказу" value={wishes} onChangeText={setWishes} placeholder="Необязательно" multiline maxLength={500} />

        <View style={[styles.summary, { backgroundColor: theme.surfaceSunken }]}>
          <View style={styles.line}><T muted>Блюда</T><T>{moneyLabel(basket.subtotal)}</T></View>
          <View style={styles.line}><T muted>Доставка</T><T>{zone ? moneyLabel(zone.fee_minor) : "по адресу"}</T></View>
          <View style={styles.line}><T weight="bold" size={18}>Итого</T><T weight="bold" size={18}>{total !== null ? moneyLabel(total) : "—"}</T></View>
        </View>

        {sendError ? (
          <View style={[styles.error, { backgroundColor: theme.dangerSoft }]} accessibilityRole="alert">
            <T size={15} style={{ color: theme.dangerSoftInk }}>{sendError}</T>
          </View>
        ) : null}
        <Button
          label={sending ? "Отправляем…" : total !== null ? `Заказать · ${moneyLabel(total)}` : "Заказать"}
          icon="send" disabled={sending || !basket.items.length} onPress={submit}
        />
        <T muted size={13} style={{ textAlign: "center" }}>Заказ придёт на кухню. Повар свяжется с вами, чтобы подтвердить время.</T>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 50, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space[3], fontSize: 16 },
  day: { width: 72, alignItems: "center" },
  summary: { borderRadius: radius.lg, padding: space[4], gap: space[2] },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  error: { borderRadius: radius.md, padding: space[3] },
});
