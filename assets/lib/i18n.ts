// English texts for menu data. menu.json, the basket and orders stay Russian (the kitchen
// reads them); only what the guest sees is translated. Missing entries fall back to Russian.
import english from "../content/menu.en.json"; // relative: also used by the mobile app
import { deliveryTimeNote } from "./delivery";
import { t } from "./language";
import type { Product } from "./types";

const words: Record<string, string> = english.words;
const dishes: Record<string, { name: string; description: string }> = english.dishes;

/** A variant, ingredient, category, allergen or city name. */
export const word = (ru: string) => t(ru, words[ru] ?? ru);
export const dishName = (id: string, ru: string) => t(ru, dishes[id]?.name ?? ru);
export const dishDescription = (product: Product) =>
  t(product.description, dishes[product.id]?.description ?? product.description);
export const timeNoteLabel = (note: string) =>
  note === deliveryTimeNote
    ? t(note, "Delivery in the afternoon or evening. We will agree the exact time with you")
    : note;

// Server messages are Russian; on the English site they are matched by error code.
const orderErrors: Record<string, string> = {
  invalid_contact: "Enter a phone number or Telegram so we can contact you.",
  invalid_address: "Enter your town or village, street and building.",
  invalid_date: "Choose one of the next five delivery days.",
  invalid_payment: "Choose a payment method.",
  invalid_items: "An order must have from 1 to 30 items.",
  invalid_quantity: "The quantity of a dish must be from 1 to 99.",
  invalid_variant: "This dish is no longer on the menu. Refresh the page.",
  price_changed: "The order total has changed. Refresh the menu and check your basket.",
  too_large: "There is too much data in the order.",
  message_too_long: "The order is too large. Shorten your requests or remove some items.",
  key_conflict: "The order has changed. Please place it again.",
  invalid_key: "Refresh the page and place the order again.",
  rate_limit: "Too many orders or attempts. Please try again later.",
  in_progress: "The order is already being sent. Wait a moment and check again.",
  delivery_unknown: "We could not confirm that the order was sent. Check the chat with the bot before ordering again.",
  verification_required: "Complete the security check and place the order again.",
  verification_failed: "The security check failed or expired. Repeat it and place the order again.",
  verification_unavailable: "The security check could not be completed. Your details are saved, please try again.",
  security_not_configured: "The security check is not set up yet. Your details are saved.",
  not_configured: "Test ordering is not set up yet. Your details are saved on this page.",
};
export const orderErrorLabel = (result: { error?: unknown; message?: unknown }) =>
  t(
    typeof result.message === "string" ? result.message : "Не удалось отправить тестовый заказ. Попробуйте позже.",
    orderErrors[String(result.error)] ?? "The test order could not be sent. Please try again later.",
  );
