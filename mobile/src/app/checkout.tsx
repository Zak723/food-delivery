import { useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance, type TextInputProps } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { moneyLabel } from "@/lib/format";
import { sendOrder, type CheckoutRequest } from "@/lib/order";
import { deliveryDays, deliveryTimeNote, hasAddressDetails, parseCustomerContact, resolveZone } from "@/lib/shared";
import { useBasket } from "@/state/basket";
import { setReceipt } from "@/state/receipt";
import { useCheckoutDraft } from "@/state/checkout-draft";
import { t, timeNoteLabel, useLanguage, word } from "@/state/language";
import { Measures } from "@/ui/measures";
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
  const language = useLanguage();
  const { theme } = useTheme();
  const { state } = useMenu();
  const basket = useBasket();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollViewInstance>(null);
  const zones = state.status === "ready" ? state.menu.service.delivery_zones : [];
  const days = useMemo(() => deliveryDays(), [language]);

  const { draft, update, clear: clearDraft } = useCheckoutDraft();
  const { name, contact, address, payment, wishes } = draft;
  // A saved day that has passed is dropped; the guest picks again.
  const date = days.some(d => d.value === draft.date) ? draft.date : "";
  const setName = (v: string) => update("name", v), setContact = (v: string) => update("contact", v);
  const setAddress = (v: string) => update("address", v), setWishes = (v: string) => update("wishes", v);
  const setDate = (v: string) => update("date", v), setPayment = (v: "revolut" | "cash") => update("payment", v);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const zone = resolveZone(address, zones);
  const parsedContact = parseCustomerContact(contact);
  const errors = {
    contact: !contact.trim() ? t("Укажите телефон или Telegram для связи.", "Enter a phone number or Telegram so we can contact you.")
      : !parsedContact ? t("Введите номер телефона с кодом страны или имя Telegram, например username.", "Enter a phone number with the country code or a Telegram name, for example username.") : "",
    address: !address.trim() ? t("Укажите адрес доставки.", "Enter the delivery address.")
      : !zone ? t("Укажите населённый пункт или ближайший город: Никосия, Ларнака, Лимассол или Пафос.", "Enter your town or village, or the nearest city: Nicosia, Larnaca, Limassol or Paphos.")
      : !hasAddressDetails(address) ? t("Добавьте улицу, дом и при необходимости квартиру.", "Add the street, building and, if needed, the flat.") : "",
    date: days.some(d => d.value === date) ? "" : t("Выберите день доставки.", "Choose a delivery day."),
    payment: payment ? "" : t("Выберите способ оплаты.", "Choose a payment method."),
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
      setReceipt(result);
      basket.completeOrder();
      clearDraft();
      router.dismissAll();
      router.push("/success");
    } catch (error) {
      setSendError(error instanceof Error ? error.message : t("Не удалось отправить заказ.", "The order could not be sent."));
    } finally {
      setSending(false);
    }
  }

  const show = (key: keyof typeof errors) => (attempted ? errors[key] : "");
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={100}>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: space[4], gap: space[5], paddingBottom: space[7] + insets.bottom }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: space[4] }}>
          <Field label={t("Ваше имя (необязательно)", "Your name (optional)")} value={name} onChangeText={setName} placeholder={t("Как к вам обращаться", "What should we call you")} autoComplete="name" textContentType="name" maxLength={80} />
          <Field label={t("Телефон или Telegram", "Phone or Telegram")} value={contact} onChangeText={setContact} placeholder={t("+357 … или username", "+357 … or username")}
            autoComplete="tel" textContentType="telephoneNumber" autoCapitalize="none" autoCorrect={false} error={show("contact")} maxLength={100} />
          <Field label={t("Куда доставить", "Delivery address")} value={address} onChangeText={setAddress} placeholder={t("Город или деревня, улица, дом, квартира", "Town or village, street, building, flat")}
            autoComplete="street-address" textContentType="fullStreetAddress" error={show("address")} maxLength={500} />
          {zone ? (
            <T size={14} style={{ color: theme.success, marginTop: -space[2] }}>{t("Доставка", "Delivery")} · {word(zone.city)} · {moneyLabel(zone.fee_minor)}</T>
          ) : null}
        </View>

        <View>
          <SectionTitle>{t("Когда доставить", "Delivery day")}</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }} accessibilityRole="radiogroup">
            {days.map(day => (
              <Choice key={day.value} selected={day.value === date} onPress={() => setDate(day.value)} label={day.label} style={styles.day}>
                <T muted size={13} style={{ textAlign: "center" }}>{day.weekday}</T>
                <T weight="bold" size={22} style={{ textAlign: "center" }}>{day.number}</T>
                <T muted size={13} style={{ textAlign: "center" }}>{day.month}</T>
              </Choice>
            ))}
          </ScrollView>
          <T muted size={14} style={{ marginTop: space[2] }}>{timeNoteLabel(deliveryTimeNote)}.</T>
          {show("date") ? <T size={14} style={{ color: theme.danger, marginTop: 4 }}>{errors.date}</T> : null}
        </View>

        <View accessibilityRole="radiogroup">
          <SectionTitle>{t("Способ оплаты", "Payment method")}</SectionTitle>
          <View style={{ gap: space[2] }}>
            <Choice selected={payment === "revolut"} onPress={() => setPayment("revolut")} label={t("Револют", "Revolut")}>
              <T weight="semibold">{t("Револют", "Revolut")} <T muted>· @innav97</T></T>
            </Choice>
            <Choice selected={payment === "cash"} onPress={() => setPayment("cash")} label={t("Наличные курьеру", "Cash to the courier")}>
              <T weight="semibold">{t("Наличные курьеру", "Cash to the courier")}</T>
            </Choice>
          </View>
          {show("payment") ? <T size={14} style={{ color: theme.danger, marginTop: 4 }}>{errors.payment}</T> : null}
        </View>

        <Field label={t("Пожелания", "Requests")} value={wishes} onChangeText={setWishes} placeholder={t("Например, позвоните перед доставкой", "For example, call before delivery")} multiline maxLength={500} />

        <View style={[styles.summary, { backgroundColor: theme.surfaceSunken }]}>
          <View style={styles.line}><T muted>{t("Стоимость блюд", "Dishes")}</T><T>{moneyLabel(basket.subtotal)}</T></View>
          <View style={styles.line}><T muted>{t("Стоимость доставки", "Delivery fee")}</T><T>{zone ? moneyLabel(zone.fee_minor) : t("Укажите адрес", "Enter the address")}</T></View>
          <Measures items={basket.items} />
          <View style={styles.line}><T weight="bold" size={18}>{t("Итого с доставкой", "Total with delivery")}</T><T weight="bold" size={18}>{total !== null ? moneyLabel(total) : "—"}</T></View>
        </View>

        {sendError ? (
          <View style={[styles.error, { backgroundColor: theme.dangerSoft }]} accessibilityRole="alert">
            <T size={15} style={{ color: theme.dangerSoftInk }}>{sendError}</T>
          </View>
        ) : null}
        <Button
          label={`${sending ? t("Отправляем…", "Sending…") : t("Оформить заказ", "Place order")} · ${moneyLabel(total ?? basket.subtotal)}`}
          icon="send" disabled={sending || !basket.items.length} onPress={submit}
        />
        <T muted size={13} style={{ textAlign: "center" }}>{t("Заказ придёт на кухню. Повар свяжется с вами, чтобы подтвердить время.", "The order goes to the kitchen. The cook will contact you to confirm the time.")}</T>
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
