import { parseCustomerContact } from "../assets/lib/contact.ts";
import { addressWords, zoneAliases, resolveZone, deliveryDays, deliveryTimeNote } from "../assets/lib/delivery.ts";
import type { Menu } from "../assets/lib/types.ts";
import { OrderError, hash, contactIdentity, limit, turnstileConfig, verifyTurnstile } from "./order-security.ts";
import { ensureWorkflow, trackingUrl, kitchenKeyboard, handleTelegram, processReminders } from "./telegram-workflow.ts";

export interface Database {
  prepare(sql: string): {
    bind(...values: (string | number | null)[]): ReturnType<Database["prepare"]>;
    first<T>(): Promise<T | null>;
    all<T>(): Promise<{ results: T[] }>;
    run(): Promise<{ meta: { changes: number } }>;
  };
}
export interface Env {
  ASSETS: { fetch(request: Request | URL): Promise<Response> };
  ORDERS_DB?: Database;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  TELEGRAM_ENABLED?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_HOSTNAMES?: string;
}
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
function text(value: unknown, label: string, max: number, required = false) {
  if (typeof value !== "string" || value.trim().length > max || (required && !value.trim()))
    throw new OrderError(400, "invalid_order", `Проверьте поле «${label}».`);
  return value.trim();
}
function canonicalOrder(input: any, menu: Menu, now: Date) {
  if (!input || typeof input !== "object") throw new OrderError(400, "invalid_order", "Проверьте данные заказа.");
  const name = text(input.customer?.name, "Имя", 80, true);
  const contact = parseCustomerContact(text(input.customer?.contact?.value, "Телефон или Telegram", 100, true));
  if (!contact) throw new OrderError(400, "invalid_contact", "Укажите телефон или Telegram для связи.");
  const address = text(input.address, "Куда доставить", 500, true);
  const zone = resolveZone(address, menu.service.delivery_zones);
  if (!zone || !addressWords(address).some(word => !zoneAliases(zone).includes(word) && !["г", "город"].includes(word)))
    throw new OrderError(400, "invalid_address", "Укажите город, улицу и дом.");
  if (!deliveryDays(now).some(day => day.value === input.delivery_date))
    throw new OrderError(400, "invalid_date", "Выберите один из ближайших пяти дней доставки.");
  if (!["revolut", "cash"].includes(input.payment))
    throw new OrderError(400, "invalid_payment", "Выберите способ оплаты.");
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > 30)
    throw new OrderError(400, "invalid_items", "В заказе должно быть от 1 до 30 позиций.");
  const items = input.items.map((row: any) => {
    if (!row || !Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 99)
      throw new OrderError(400, "invalid_quantity", "Количество блюда должно быть от 1 до 99.");
    const product = menu.products.find(p => p.variants.some(v => v.id === row.variant_id));
    const variant = product?.variants.find(v => v.id === row.variant_id);
    if (!product || !variant) throw new OrderError(400, "invalid_variant", "Блюдо больше не найдено в меню. Обновите страницу.");
    return {
      product_id: product.id, product_name: product.name,
      variant_id: variant.id, variant_name: variant.name,
      price_minor: variant.price_minor, portion: variant.portion,
      quantity: row.quantity, notes: text(row.notes ?? "", "Пожелания к блюду", 300),
    };
  });
  const subtotal = items.reduce((sum: number, row: typeof items[number]) => sum + row.price_minor * row.quantity, 0);
  const total = subtotal + zone.fee_minor;
  if (input.total_minor !== total)
    throw new OrderError(409, "price_changed", "Стоимость заказа изменилась. Обновите меню и проверьте корзину.");
  return {
    customer: { name, contact }, items, address, city: zone.city,
    delivery_date: input.delivery_date as string, delivery_time_note: deliveryTimeNote,
    courier_instructions: text(input.courier_instructions ?? "", "Инструкции для курьера", 500),
    payment: input.payment as string, wishes: text(input.wishes ?? "", "Пожелания", 500),
    subtotal_minor: subtotal, delivery_fee_minor: zone.fee_minor, total_minor: total, currency: "EUR",
  };
}
type Order = ReturnType<typeof canonicalOrder>;
function telegramMessage(order: Order, id: string) {
  const money = (n: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "EUR" }).format(n / 100);
  return [
    "ТЕСТОВЫЙ ЗАКАЗ", `№ ${id}`, "",
    ...order.items.map((row: Order["items"][number]) => [
      `${row.product_name}${row.variant_name === "Порция" ? "" : " · " + row.variant_name} × ${row.quantity} — ${money(row.price_minor * row.quantity)}`,
      row.notes ? `  Пожелания: ${row.notes}` : "",
    ].filter(Boolean).join("\n")), "",
    `Блюда: ${money(order.subtotal_minor)}`, `Доставка: ${money(order.delivery_fee_minor)}`, `Итого: ${money(order.total_minor)}`, "",
    `Клиент: ${order.customer.name}`, `Контакт: ${order.customer.contact.value}`,
    `Адрес: ${order.address}`, `День доставки: ${order.delivery_date}`, order.delivery_time_note,
    `Оплата: ${order.payment === "cash" ? "Наличные курьеру" : "Револют (перевод не проверен)"}`,
    order.courier_instructions ? `Курьеру: ${order.courier_instructions}` : "",
    order.wishes ? `Пожелания: ${order.wishes}` : "",
  ].filter(line => line !== "").join("\n");
}
async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new OrderError(400, "empty_body", "Проверьте данные заказа.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 32_768) { await reader.cancel(); throw new OrderError(413, "too_large", "Слишком много данных в заказе."); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new OrderError(400, "invalid_json", "Не удалось прочитать данные заказа."); }
}
interface SavedOrder { id: string; payload_hash: string; status: string; payload_json: string; created_at: number }
async function sentOrder(row: SavedOrder, db: Database, duplicate = false) {
  const workflow = await ensureWorkflow(db, row.id);
  return json({ id: row.id, test: true, status: "sent", duplicate, order: JSON.parse(row.payload_json), created_at: row.created_at, tracking_url: trackingUrl(workflow.tracking_token) });
}
function existingOrder(row: SavedOrder, payloadHash: string, db: Database) {
  if (row.payload_hash !== payloadHash) throw new OrderError(409, "key_conflict", "Состав заказа изменился. Повторите оформление.");
  if (row.status === "sent") return sentOrder(row, db);
  if (row.status === "uncertain") throw new OrderError(409, "delivery_unknown", "Отправка уже выполнялась. Проверьте чат с ботом перед повторным заказом.");
  return null;
}

export function createWorker(options: { telegramFetch?: typeof fetch; turnstileFetch?: typeof fetch; now?: () => Date; allowLocalTestKeys?: boolean } = {}) {
  const send = options.telegramFetch ?? fetch;
  const now = options.now ?? (() => new Date());
  return {
    async scheduled(_controller: unknown, env: Env) { await processReminders(env, send, now()); },
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);
      if (url.pathname === "/api/telegram/webhook") return handleTelegram(request, env, send, now());
      if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
      if (url.pathname === "/api/order-config" && request.method === "GET") {
        try { return json({ siteKey: turnstileConfig(env, url, options.allowLocalTestKeys).siteKey }); }
        catch (error) { return json({ message: error instanceof OrderError ? error.message : "Проверка недоступна." }, 503); }
      }
      if (url.pathname !== "/api/orders") return json({ error: "not_found", message: "Не найдено." }, 404);
      if (request.method !== "POST") return json({ error: "method_not_allowed", message: "Используйте POST." }, 405);
      try {
        if (request.headers.get("Origin") !== url.origin || request.headers.get("Sec-Fetch-Site") === "cross-site")
          throw new OrderError(403, "invalid_origin", "Оформите заказ на сайте.");
        if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json")
          throw new OrderError(415, "invalid_content_type", "Не удалось прочитать заказ.");
        if (env.TELEGRAM_ENABLED !== "true" || !env.TELEGRAM_BOT_TOKEN || !/^[1-9]\d+$/.test(env.TELEGRAM_CHAT_ID ?? "") || !env.ORDERS_DB)
          throw new OrderError(503, "not_configured", "Тестовая отправка пока не настроена. Данные формы сохранены на этой странице.");
        const key = request.headers.get("Idempotency-Key") ?? "";
        if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(key))
          throw new OrderError(400, "invalid_key", "Обновите страницу и повторите оформление.");
        const input = await readBody(request);
        const db = env.ORDERS_DB;
        const clock = now();
        const timestamp = clock.getTime();
        // A successful retry with its unguessable key needs no new challenge.
        // Rate-limit all other attempts before menu lookup and upstream verification.
        const byKey = await db.prepare("SELECT * FROM orders WHERE request_key = ?").bind(key).first<SavedOrder>();
        if (!byKey || byKey.status !== "sent")
          await limit(db, "ip:" + await hash(request.headers.get("CF-Connecting-IP") ?? "local"), timestamp, 600_000, 10, "Слишком много попыток с этого подключения. Попробуйте через 10 минут.");
        const menuResponse = await env.ASSETS.fetch(new URL("/output/menu_delivery/menu.json", url));
        if (!menuResponse.ok) throw new Error("Menu unavailable");
        const order = canonicalOrder(input, await menuResponse.json() as Menu, clock);
        const payload = JSON.stringify(order);
        const payloadHash = await hash(payload);
        let saved = byKey;
        if (saved) {
          const response = await existingOrder(saved, payloadHash, db);
          if (response) return response;
          if (saved.status === "pending") throw new OrderError(409, "in_progress", "Заказ уже отправляется. Подождите и повторите проверку.");
        }
        await verifyTurnstile(input.turnstile_token, turnstileConfig(env, url, options.allowLocalTestKeys), request, options.turnstileFetch ?? fetch);
        const identity = contactIdentity(order.customer.contact);
        const normal = (value: string) => value.trim().replace(/\s+/g, " ");
        const lines = new Map<string, number>();
        for (const item of order.items) {
          const line = JSON.stringify([item.variant_id, normal(item.notes), item.price_minor]);
          lines.set(line, (lines.get(line) ?? 0) + item.quantity);
        }
        const fingerprint = await hash(JSON.stringify({ ...order,
          customer: { name: normal(order.customer.name).toLowerCase(), contact: identity },
          address: normal(order.address).toLowerCase(), courier_instructions: normal(order.courier_instructions), wishes: normal(order.wishes),
          items: [...lines].sort(([a], [b]) => a.localeCompare(b)),
        }));
        const id = saved?.id ?? crypto.randomUUID();
        const message = telegramMessage(order, id);
        if (message.length > 3100) throw new OrderError(400, "message_too_long", "Заказ слишком большой. Сократите пожелания или количество позиций.");
        await db.prepare("DELETE FROM order_duplicate_guards WHERE expires_at <= ?").bind(timestamp).run();
        const guard = await db.prepare("INSERT INTO order_duplicate_guards (fingerprint, order_id, expires_at) VALUES (?, ?, ?) ON CONFLICT(fingerprint) DO NOTHING RETURNING order_id")
          .bind(fingerprint, id, timestamp + 120_000).first<{ order_id: string }>();
        if (!guard) {
          const previous = await db.prepare("SELECT orders.* FROM order_duplicate_guards JOIN orders ON orders.id = order_duplicate_guards.order_id WHERE fingerprint = ?").bind(fingerprint).first<SavedOrder>();
          if (previous?.status === "sent") return sentOrder(previous, db, true);
          if (previous?.status === "uncertain") throw new OrderError(409, "delivery_unknown", "Такой заказ уже отправлялся. Проверьте чат с ботом перед повторным заказом.");
          throw new OrderError(409, "in_progress", "Такой заказ уже отправляется. Подождите и повторите проверку.");
        }
        try {
          if (!saved) await limit(db, "contact:" + await hash(identity), timestamp, 900_000, 3, "С этого контакта уже оформлено 3 заказа за 15 минут. Попробуйте позже.");
          if (saved) {
            const claimed = await db.prepare("UPDATE orders SET status = 'pending' WHERE request_key = ? AND status = 'failed'").bind(key).run();
            if (!claimed.meta.changes) throw new OrderError(409, "in_progress", "Заказ уже отправляется. Подождите.");
          } else {
            const inserted = await db.prepare("INSERT OR IGNORE INTO orders (id, request_key, payload_hash, payload_json, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)")
              .bind(id, key, payloadHash, payload, timestamp).run();
            if (!inserted.meta.changes) {
              saved = await db.prepare("SELECT * FROM orders WHERE request_key = ?").bind(key).first<SavedOrder>();
              if (saved) { const response = await existingOrder(saved, payloadHash, db); if (response) return response; }
              throw new OrderError(409, "in_progress", "Заказ уже отправляется. Подождите.");
            }
          }
        } catch (error) {
          await db.prepare("DELETE FROM order_duplicate_guards WHERE fingerprint = ? AND order_id = ?").bind(fingerprint, id).run();
          throw error;
        }
        let response: Response;
        let result: any;
        const workflow = await ensureWorkflow(db, id);
        try {
          response = await send(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text: message + "\n\n🆕 Новый\n⏳ Оплата не подтверждена\nУведомления клиенту: не подключены", reply_markup: kitchenKeyboard(workflow), link_preview_options: { is_disabled: true } }),
            signal: AbortSignal.timeout(15_000),
          });
          result = await response.json();
        } catch {
          await db.prepare("UPDATE orders SET status = 'uncertain' WHERE id = ?").bind(id).run();
          throw new OrderError(502, "delivery_unknown", "Не удалось подтвердить отправку. Проверьте чат с ботом перед повторным заказом.");
        }
        if (!response.ok || result?.ok !== true || !Number.isInteger(result.result?.message_id)) {
          const uncertain = response.status >= 500 || result?.ok !== false;
          await db.prepare("UPDATE orders SET status = ? WHERE id = ?").bind(uncertain ? "uncertain" : "failed", id).run();
          if (!uncertain) await db.prepare("DELETE FROM order_duplicate_guards WHERE fingerprint = ? AND order_id = ?").bind(fingerprint, id).run();
          throw new OrderError(502, uncertain ? "delivery_unknown" : "telegram_failed", uncertain
            ? "Не удалось подтвердить отправку. Проверьте чат с ботом перед повторным заказом."
            : "Telegram не принял тестовый заказ. Проверьте настройки бота и повторите попытку.");
        }
        await db.prepare("UPDATE orders SET status = 'sent', telegram_message_id = ? WHERE id = ?").bind(result.result.message_id, id).run();
        return json({ id, test: true, status: "sent", tracking_url: trackingUrl(workflow.tracking_token) }, 201);
      } catch (error) {
        if (error instanceof OrderError) return json({ error: error.code, message: error.message }, error.status);
        // Never log tokens, addresses, contact data or upstream response bodies.
        return json({ error: "server_error", message: "Не удалось обработать заказ. Данные формы сохранены; повторите попытку позже." }, 503);
      }
    },
  };
}
export default createWorker();
