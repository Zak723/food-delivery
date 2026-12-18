import * as Crypto from "expo-crypto";
import { ORDERS_URL } from "./config";
import { orderErrorLabel } from "@shared/i18n";
import { t } from "@/state/language";
import type { BasketItem } from "./types";

export interface CheckoutRequest {
  customer: { name: string; contact: { type: "phone" | "telegram"; value: string } };
  items: BasketItem[];
  address: string;
  city: string;
  delivery_date: string;
  delivery_time_note: string;
  courier_instructions: string;
  payment: "revolut" | "cash";
  wishes: string;
  subtotal_minor: number;
  delivery_fee_minor: number;
  total_minor: number;
  currency: "EUR";
}

export interface OrderResult { id: string; trackingUrl?: string; duplicate: boolean; order: CheckoutRequest }

/** One key per order content: a retry of the same order is recognised by the server and not sent twice. */
let attempt: { signature: string; key: string } | null = null;

export async function sendOrder(request: CheckoutRequest): Promise<OrderResult> {
  const signature = JSON.stringify(request);
  if (attempt?.signature !== signature) attempt = { signature, key: Crypto.randomUUID() };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25_000);
  let response: Response;
  try {
    response = await fetch(ORDERS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.key, "X-FD-Client": "mobile-app" },
      body: signature,
      signal: controller.signal,
    });
  } catch {
    throw new Error(t("Не удалось связаться с кухней. Проверьте интернет и повторите: заказ не продублируется.",
      "Could not reach the kitchen. Check your connection and try again: the order will not be duplicated."));
  } finally {
    clearTimeout(timer);
  }
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== "sent" || typeof result.id !== "string")
    throw new Error(result?.error === "mobile_disabled"
      ? t("Заказ из приложения пока не включён. Оформите его на сайте.", "Ordering from the app is not switched on yet. Please order on the website.")
      : result ? orderErrorLabel(result) : t("Не удалось отправить заказ. Попробуйте ещё раз.", "The order could not be sent. Please try again."));
  attempt = null;
  const trackingUrl = typeof result.tracking_url === "string" && result.tracking_url.startsWith("https://t.me/") ? result.tracking_url : undefined;
  return { id: result.id, trackingUrl, duplicate: result.duplicate === true, order: result.order ?? request };
}
