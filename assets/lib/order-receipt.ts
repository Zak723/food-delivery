import { orderNumber } from "./order-number";
import type { BasketItem } from "./types";
import { amountRange, basketMeasures, moneyLabel } from "./menu";
import { locale, t } from "./language";
import { dishName, timeNoteLabel, word } from "./i18n";

export interface CheckoutRequest {
  customer: { name: string; contact: { type: "phone" | "telegram"; value: string } };
  items: BasketItem[];
  address: string;
  city: string;
  delivery_date: string;
  delivery_time_note: string;
  courier_instructions: string;
  payment: string;
  wishes: string;
  subtotal_minor: number;
  delivery_fee_minor: number;
  total_minor: number;
  currency: string;
}
export interface OrderReceipt {
  id: string;
  test: boolean;
  sentAt: string;
  order: CheckoutRequest;
  duplicate?: boolean;
  trackingUrl?: string;
}
export const receiptDate = (date: string) => new Intl.DateTimeFormat(locale(), {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
}).format(new Date(date + "T12:00:00Z"));
export const receiptPayment = (payment: string) => payment === "cash"
  ? t("Наличные курьеру", "Cash to the courier") : t("Револют · перевод не проверен", "Revolut · transfer not verified");

export function receiptText(receipt: OrderReceipt) {
  const { order } = receipt;
  const { sums, incomplete } = basketMeasures(order.items);
  return [
    receipt.test ? t("ТЕСТОВЫЙ ЗАКАЗ ОТПРАВЛЕН", "TEST ORDER SENT") : t("ЗАКАЗ ОТПРАВЛЕН", "ORDER SENT"),
    `№ ${orderNumber(receipt.id)}`, "",
    ...order.items.map(item => [
      `${dishName(item.product_id, item.product_name)}${item.variant_name === "Порция" ? "" : " · " + word(item.variant_name)} × ${item.quantity} — ${moneyLabel(item.price_minor * item.quantity)}`,
      `${t("Цена за единицу", "Unit price")}: ${moneyLabel(item.price_minor)}${item.portion ? " / " + amountRange(item.portion.min, item.portion.max, item.portion.unit) : t(" · фасовка не указана", " · pack size not specified")}`,
      item.notes ? `${t("Пожелания к блюду", "Dish requests")}: ${item.notes}` : "",
    ].filter(Boolean).join("\n")), "",
    sums.g.max ? `${t("Суммарный вес", "Total weight")}: ${amountRange(sums.g.min, sums.g.max, "g")}` : "",
    sums.ml.max ? `${t("Суммарный объём", "Total volume")}: ${amountRange(sums.ml.min, sums.ml.max, "ml")}` : "",
    sums.piece.max ? `${t("Количество штучных блюд", "Items sold by the piece")}: ${amountRange(sums.piece.min, sums.piece.max, "piece")}` : "",
    incomplete ? t("Вес и объём рассчитаны по известной фасовке.", "Weight and volume are based on the known pack sizes.") : "",
    `${t("Блюда", "Dishes")}: ${moneyLabel(order.subtotal_minor)}`,
    `${t("Доставка", "Delivery")}: ${moneyLabel(order.delivery_fee_minor)}`,
    `${t("Итого", "Total")}: ${moneyLabel(order.total_minor)}`, "",
    `${t("Имя", "Name")}: ${order.customer.name || t("Не указано", "Not specified")}`, `${t("Контакт", "Contact")}: ${order.customer.contact.value}`,
    `${t("Адрес", "Address")}: ${order.address}`, `${t("Когда", "When")}: ${receiptDate(order.delivery_date)}`,
    timeNoteLabel(order.delivery_time_note), `${t("Способ оплаты", "Payment method")}: ${receiptPayment(order.payment)}`,
    order.courier_instructions ? `${t("Курьеру", "For the courier")}: ${order.courier_instructions}` : "",
    order.wishes ? `${t("Пожелания", "Requests")}: ${order.wishes}` : "",
  ].filter(line => line !== "").join("\n");
}
