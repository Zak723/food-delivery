import { orderNumber } from "./order-number";
import type { BasketItem } from "./types";
import { amountRange, basketMeasures, moneyLabel } from "./menu";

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
export const receiptDate = (date: string) => new Intl.DateTimeFormat("ru-RU", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
}).format(new Date(date + "T12:00:00Z"));
export const receiptPayment = (payment: string) => payment === "cash"
  ? "Наличные курьеру" : "Револют · перевод не проверен";

export function receiptText(receipt: OrderReceipt) {
  const { order } = receipt;
  const { sums, incomplete } = basketMeasures(order.items);
  return [
    receipt.test ? "ТЕСТОВЫЙ ЗАКАЗ ОТПРАВЛЕН" : "ЗАКАЗ ОТПРАВЛЕН",
    `№ ${orderNumber(receipt.id)}`, "",
    ...order.items.map(item => [
      `${item.product_name}${item.variant_name === "Порция" ? "" : " · " + item.variant_name} × ${item.quantity} — ${moneyLabel(item.price_minor * item.quantity)}`,
      `Цена за единицу: ${moneyLabel(item.price_minor)}${item.portion ? " / " + amountRange(item.portion.min, item.portion.max, item.portion.unit) : " · фасовка не указана"}`,
      item.notes ? `Пожелания к блюду: ${item.notes}` : "",
    ].filter(Boolean).join("\n")), "",
    sums.g.max ? `Суммарный вес: ${amountRange(sums.g.min, sums.g.max, "g")}` : "",
    sums.ml.max ? `Суммарный объём: ${amountRange(sums.ml.min, sums.ml.max, "ml")}` : "",
    sums.piece.max ? `Количество штучных блюд: ${amountRange(sums.piece.min, sums.piece.max, "piece")}` : "",
    incomplete ? "Вес и объём рассчитаны по известной фасовке." : "",
    `Блюда: ${moneyLabel(order.subtotal_minor)}`,
    `Доставка: ${moneyLabel(order.delivery_fee_minor)}`,
    `Итого: ${moneyLabel(order.total_minor)}`, "",
    `Имя: ${order.customer.name || "Не указано"}`, `Контакт: ${order.customer.contact.value}`,
    `Адрес: ${order.address}`, `Когда: ${receiptDate(order.delivery_date)}`,
    order.delivery_time_note, `Способ оплаты: ${receiptPayment(order.payment)}`,
    order.courier_instructions ? `Курьеру: ${order.courier_instructions}` : "",
    order.wishes ? `Пожелания: ${order.wishes}` : "",
  ].filter(line => line !== "").join("\n");
}
