import { orderNumber } from "../assets/lib/order-number.ts";
import type { Database, Env } from "./worker.ts";
import type { CheckoutRequest } from "../assets/lib/order-receipt.ts";
import { deliveryTimeNote } from "../assets/lib/delivery.ts";
import { amountRange, basketMeasures } from "../assets/lib/measures.ts";

export const stages = {
  new: "🆕 Новые", accepted: "✅ Принятые", cooking: "🍳 Готовим", ready: "📦 Готовы к отправке",
  delivering: "🚗 В доставке", completed: "🏁 Завершённые", cancelled: "❌ Отменённые",
};
type Stage = keyof typeof stages;
const stageLabel: Record<Stage, string> = {
  new: "🆕 Новый", accepted: "✅ Принят", cooking: "🍳 Готовим", ready: "📦 Готов к отправке",
  delivering: "🚗 В доставке", completed: "🏁 Завершён", cancelled: "❌ Отменён",
};
export interface Workflow {
  order_id: string; tracking_token: string; stage: Stage; revision: number;
  agreed_time: string; cancellation_reason: string; received_at: number | null;
  paid_method: "cash" | "revolut" | null; paid_at: number | null;
  customer_chat: string | null; customer_notice: string; unpaid_reminded: number; new_reminded: number;
}
interface Row extends Workflow { payload_json: string; created_at: number; telegram_message_id: number | null }
interface Session { selected_date: string; pending_action: string | null; pending_order: string | null; pending_revision: number | null; expires_at: number }
interface Button { text: string; callback_data: string }
type Keyboard = { inline_keyboard: Button[][] };
type Sender = typeof fetch;
const button = (text: string, callback_data: string): Button => ({ text, callback_data });
const keyboard = (...rows: Button[][]): Keyboard => ({ inline_keyboard: rows });
const money = (value: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "EUR" }).format(value / 100);
const next: Partial<Record<Stage, Stage>> = { new: "accepted", accepted: "cooking", cooking: "ready", ready: "delivering", delivering: "completed" };
const actionText: Partial<Record<Stage, string>> = { cooking: "Начать готовить", ready: "Готов к отправке", delivering: "Передан курьеру", completed: "Заказ получен клиентом" };
const select = "SELECT w.*, o.payload_json, o.created_at, o.telegram_message_id FROM order_workflow w JOIN orders o ON o.id = w.order_id WHERE o.status = 'sent'";
const dateLabel = (date: string) => new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" }).format(new Date(date + "T12:00:00Z"));
export function today(now: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Nicosia", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function addDays(date: string, days: number) { const d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
function validDate(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value; }
function parseDate(value: string) { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value); const date = m ? `${m[3]}-${m[2]}-${m[1]}` : value; return validDate(date) ? date : null; }

export async function ensureWorkflow(db: Database, id: string): Promise<Workflow> {
  await db.prepare("INSERT OR IGNORE INTO order_workflow(order_id,tracking_token) VALUES(?,?)")
    .bind(id, crypto.randomUUID().replaceAll("-", "")).run();
  return (await db.prepare("SELECT * FROM order_workflow WHERE order_id = ?").bind(id).first<Workflow>())!;
}
export const trackingUrl = (token: string) => `https://t.me/TestZakharFoodBot?start=order_${token}`;
export function kitchenKeyboard(w: Workflow): Keyboard {
  const rows: Button[][] = [];
  const cmd = (prefix: string, action: string) => `${prefix}:${w.order_id}:${w.revision}:${action}`;
  if (w.stage === "new") rows.push([button("✅ Принять", cmd("s", "accepted")), button("Уточнить", `q:${w.order_id}`)]);
  if (w.stage !== "new" && next[w.stage]) rows.push([button(actionText[next[w.stage]!]!, cmd("s", next[w.stage]!))]);
  if (w.stage === "completed" && !w.paid_method) rows.push([button("💵 Получены наличные", cmd("p", "cash"))], [button("💳 Получен перевод Revolut", cmd("p", "revolut"))]);
  if (!["completed", "cancelled"].includes(w.stage)) rows.push([button("❌ Отменить", cmd("s", "cancelled"))]);
  rows.push([button("☰ Заказы", "all")]);
  return keyboard(...rows);
}
async function telegram(env: Pick<Env, "TELEGRAM_BOT_TOKEN">, send: Sender, method: string, body: object) {
  const response = await send(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json() as { ok?: boolean; result?: { message_id: number }; error_code?: number; description?: string };
  if (!response.ok || !result.ok) {
    // Telegram returns 400 for editing an already up-to-date card.
    if (method === "editMessageText" && result.description?.includes("message is not modified")) return;
    throw new TelegramError(result.error_code ?? response.status);
  }
  return result.result;
}
export async function configureKitchenMenu(env: Pick<Env, "TELEGRAM_BOT_TOKEN" | "TELEGRAM_CHAT_ID">, send: Sender = fetch) {
  if (!env.TELEGRAM_BOT_TOKEN || !/^[1-9]\d+$/.test(env.TELEGRAM_CHAT_ID ?? "")) throw new Error("Не настроен личный чат кухни.");
  await telegram(env, send, "setMyCommands", {
    scope: { type: "chat", chat_id: env.TELEGRAM_CHAT_ID },
    commands: [
      { command: "orders", description: "Все заказы по статусам" },
      { command: "today", description: "Заказы на сегодня" },
    ],
  });
  await telegram(env, send, "setChatMenuButton", { chat_id: env.TELEGRAM_CHAT_ID, menu_button: { type: "commands" } });
}
class TelegramError extends Error {
  code: number;
  constructor(code: number) { super("Telegram request failed"); this.code = code; }
}
const getRow = (db: Database, id: string) => db.prepare(select + " AND w.order_id = ?").bind(id).first<Row>();
async function rows(db: Database) {
  await db.prepare("INSERT OR IGNORE INTO order_workflow(order_id,tracking_token) SELECT id,lower(hex(randomblob(16))) FROM orders WHERE status = 'sent'").run();
  return (await db.prepare(select + " ORDER BY json_extract(o.payload_json,'$.delivery_date'), o.created_at").all<Row>()).results;
}
const unpaid = (r: Pick<Workflow, "stage" | "paid_method" | "received_at">, now: Date) => r.stage === "completed" && !r.paid_method && r.received_at !== null && r.received_at <= now.getTime() - 30 * 60_000;
const payment = (r: Pick<Workflow, "paid_method">) => r.paid_method ? `${r.paid_method === "cash" ? "💵 Наличные" : "💳 Revolut"} · оплата подтверждена` : "⏳ Оплата не подтверждена";
const notice = (r: Pick<Workflow, "customer_notice">) => ({ not_connected: "не подключены", connected: "подключены", blocked: "бот заблокирован / чат недоступен", failed: "ошибка доставки, повторим" })[r.customer_notice] ?? "не подключены";
type CardState = Pick<Workflow, "stage" | "paid_method" | "paid_at" | "received_at" | "customer_notice" | "cancellation_reason">;
export function kitchenOrderText(o: CheckoutRequest, id: string, r: CardState = {
  stage: "new", paid_method: null, paid_at: null, received_at: null, customer_notice: "not_connected", cancellation_reason: "",
}, now = new Date()) {
  const date = new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(o.delivery_date + "T12:00:00Z"));
  const { sums, incomplete } = basketMeasures(o.items);
  const lines = (values: (string | false)[]) => values.filter(Boolean).join("\n");
  return [
    lines(["ТЕСТОВЫЙ ЗАКАЗ", `№ ${orderNumber(id)}`, stageLabel[r.stage], `Дата: ${date} · во второй половине дня`, `Город: ${o.city}`, `Итого: ${money(o.total_minor)}`, r.cancellation_reason ? `Причина отмены: ${r.cancellation_reason}` : ""]),
    lines(["Состав заказа", ...o.items.map(i => `${i.product_name}${i.variant_name === "Порция" ? "" : " · " + i.variant_name} × ${i.quantity} — ${money(i.price_minor * i.quantity)}${i.notes ? "\n  Пожелания к блюду: " + i.notes : ""}`)]),
    lines([
      `Стоимость блюд: ${money(o.subtotal_minor)}`, `Стоимость доставки: ${money(o.delivery_fee_minor)}`,
      sums.ml.max > 0 && `Объём: ${amountRange(sums.ml.min, sums.ml.max, "ml")}`,
      sums.g.max > 0 && `Вес: ${amountRange(sums.g.min, sums.g.max, "g")}`,
      sums.piece.max > 0 && `Штучные блюда: ${amountRange(sums.piece.min, sums.piece.max, "piece")}`,
      incomplete && "Вес/объём указаны не для всех блюд.",
      o.wishes ? `Пожелания: ${o.wishes}` : "",
    ]),
    lines([`Имя клиента: ${o.customer.name || "Не указано"}`, `Контакт: ${o.customer.contact.value}`, `Адрес: ${o.address}`, o.courier_instructions ? `Курьеру: ${o.courier_instructions}` : ""]),
    `Уведомления клиенту: ${notice(r)}`,
    lines([
      `Способ оплаты: ${(r.paid_method ?? o.payment) === "cash" ? "наличные" : "Revolut"}`, payment(r),
      r.paid_at ? `Подтверждена: ${new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Nicosia", dateStyle: "short", timeStyle: "short" }).format(r.paid_at)}` : "",
      unpaid(r, now) && "⚠️ НЕОПЛАЧЕН · более 30 минут после получения",
    ]),
  ].join("\n\n");
}
export function kitchenOrderEntities(text: string) {
  if (!text.startsWith("ТЕСТОВЫЙ ЗАКАЗ\n№ ")) return [];
  // Telegram entity offsets use UTF-16, just like JavaScript string indices.
  let offset = 0;
  return text.split("\n").slice(0, 6).flatMap((line, index) => {
    const entity = index >= 3 ? [{ type: "bold" as const, offset, length: line.length }] : [];
    offset += line.length + 1;
    return entity;
  });
}
function card(r: Row, now: Date) {
  return kitchenOrderText(JSON.parse(r.payload_json) as CheckoutRequest, r.order_id, r, now);
}
async function show(env: Env, send: Sender, chat: string, text: string, markup?: Keyboard, message?: number) {
  return telegram(env, send, message ? "editMessageText" : "sendMessage", {
    chat_id: chat, ...(message ? { message_id: message } : {}), text, entities: kitchenOrderEntities(text), ...(markup ? { reply_markup: markup } : {}), link_preview_options: { is_disabled: true },
  });
}
async function refresh(env: Env, send: Sender, id: string, now: Date, message?: number) {
  const r = await getRow(env.ORDERS_DB!, id);
  if (!r) return;
  const original = r.telegram_message_id;
  if (original) {
    try { await show(env, send, env.TELEGRAM_CHAT_ID!, card(r, now), kitchenKeyboard(r), original); }
    catch { if (!message || message === original) await show(env, send, env.TELEGRAM_CHAT_ID!, card(r, now), kitchenKeyboard(r)); }
  }
  if (message && message !== original) await show(env, send, env.TELEGRAM_CHAT_ID!, card(r, now), kitchenKeyboard(r), message);
}
async function session(db: Database, chat: string, now: Date) {
  await db.prepare("INSERT OR IGNORE INTO bot_sessions(chat_id,selected_date) VALUES(?,?)").bind(chat, today(now)).run();
  return (await db.prepare("SELECT * FROM bot_sessions WHERE chat_id = ?").bind(chat).first<Session>())!;
}
async function clearPending(db: Database, chat: string) { await db.prepare("UPDATE bot_sessions SET pending_action = NULL,pending_order = NULL,pending_revision = NULL,expires_at = 0 WHERE chat_id = ?").bind(chat).run(); }
async function prompt(env: Env, send: Sender, chat: string, action: string, text: string, now: Date, r?: Workflow) {
  await env.ORDERS_DB!.prepare("UPDATE bot_sessions SET pending_action = ?,pending_order = ?,pending_revision = ?,expires_at = ? WHERE chat_id = ?")
    .bind(action, r?.order_id ?? null, r?.revision ?? null, now.getTime() + 15 * 60_000, chat).run();
  await show(env, send, chat, text, keyboard([button("← Отмена ввода", "menu")]));
}
async function menu(env: Env, send: Sender, chat: string, date: string, now: Date, message?: number) {
  const list = await rows(env.ORDERS_DB!);
  const keys = Object.keys(stages) as Stage[];
  const buttons = keys.map(stage => button(`${stages[stage]} · ${list.filter(r => r.stage === stage && (date === "all" || stage === "new" || JSON.parse(r.payload_json).delivery_date === date)).length}`, `list:${stage}:0`));
  await show(env, send, chat, date === "all" ? "📋 Все заказы · все даты\nВыберите статус:" : `📅 Заказы на ${dateLabel(date)}\nНовые и неоплаченные — за все даты.`, keyboard(
    [button(date === "all" ? "✓ Все даты" : "☰ Все заказы", "all")],
    [button("📋 Сегодня", "today"), button("📅 На другую дату", `dates:${today(now)}`)],
    ...buttons.map(b => [b]), [button(`⚠️ Неоплаченные · ${list.filter(r => unpaid(r, now)).length}`, "list:unpaid:0")],
  ), message);
}
async function dates(env: Env, send: Sender, chat: string, start: string, now: Date, message?: number) {
  const list = await rows(env.ORDERS_DB!);
  const days = Array.from({ length: 7 }, (_, i) => { const date = addDays(start, i); return button(`${date === today(now) ? "Сегодня" : date === addDays(today(now), 1) ? "Завтра" : dateLabel(date)} (${list.filter(r => JSON.parse(r.payload_json).delivery_date === date && r.stage !== "cancelled").length})`, `date:${date}`); });
  await show(env, send, chat, "На какую дату показать заказы? В скобках — количество заказов без отменённых.", keyboard(
    [days[0], days[1]], [days[2], days[3]], [days[4], days[5]], [days[6]],
    [button("← 7 дней", `dates:${addDays(start, -7)}`), button("7 дней →", `dates:${addDays(start, 7)}`)],
    [button("Ввести дату", "custom_date")], [button("← Меню", "menu")],
  ), message);
}
async function orderList(env: Env, send: Sender, chat: string, date: string, stage: string, page: number, now: Date, message?: number) {
  if (!(stage in stages) && stage !== "unpaid") return;
  const list = (await rows(env.ORDERS_DB!)).filter(r => stage === "unpaid" ? unpaid(r, now) : r.stage === stage && (date === "all" || stage === "new" || JSON.parse(r.payload_json).delivery_date === date));
  const offset = Math.max(0, Math.min(page, Math.max(0, Math.ceil(list.length / 8) - 1))) * 8;
  await show(env, send, chat, `${stage === "unpaid" ? "⚠️ Неоплаченные · все даты" : stages[stage as Stage] + (date === "all" || stage === "new" ? " · все даты" : " · " + dateLabel(date))}\n${list.length ? "Выберите заказ:" : "Заказов нет."}`, keyboard(
    ...list.slice(offset, offset + 8).map(r => { const o = JSON.parse(r.payload_json) as CheckoutRequest; return [button(`${unpaid(r, now) ? "⚠️ " : ""}№${orderNumber(r.order_id)} · ${o.customer.name.slice(0, 24)} · ${money(o.total_minor)} · ${dateLabel(o.delivery_date)}`, `o:${r.order_id}`)]; }),
    ...(offset > 0 ? [[button("← Предыдущие", `list:${stage}:${offset / 8 - 1}`)]] : []),
    ...(offset + 8 < list.length ? [[button("Следующие →", `list:${stage}:${offset / 8 + 1}`)]] : []),
    [button("← Меню", "menu")],
  ), message);
}
async function customerSummary(env: Env, send: Sender, chat: string, r: Row) {
  const o = JSON.parse(r.payload_json) as CheckoutRequest;
  await show(env, send, chat, `Уведомления подключены ✅\nЗаказ №${orderNumber(r.order_id)}\n${stageLabel[r.stage]}\nДоставка: ${dateLabel(o.delivery_date)} · во второй половине дня\n${money(o.total_minor)} · ${payment(r)}${r.cancellation_reason ? "\nПричина отмены: " + r.cancellation_reason : ""}`);
}

// Events are written by SQLite triggers in the same transaction as the change.
// Retries are durable; a network timeout may still result in a duplicate Telegram message.
export async function flushEvents(env: Env, send: Sender, now: Date) {
  const db = env.ORDERS_DB!;
  const changed = new Set<string>();
  const events = (await db.prepare("SELECT * FROM bot_events WHERE delivered = 0 AND retry_at <= ? ORDER BY rowid LIMIT 20").bind(now.getTime()).all<{
    id: string; order_id: string; target_chat: string; kind: string; stage: Stage; agreed_time: string; reason: string; paid_method: string | null;
  }>()).results;
  for (const e of events) {
    const first = await db.prepare("SELECT id FROM bot_events WHERE order_id = ? AND delivered = 0 ORDER BY rowid LIMIT 1").bind(e.order_id).first<{ id: string }>();
    if (first?.id !== e.id) continue; // Do not announce cooking before a delayed acceptance.
    const claimed = await db.prepare("UPDATE bot_events SET retry_at = ?,attempts = attempts + 1 WHERE id = ? AND delivered = 0 AND retry_at <= ?").bind(now.getTime() + 60_000, e.id, now.getTime()).run();
    if (!claimed.meta.changes) continue;
    const order = await getRow(db, e.order_id);
    const deliveryDate = order ? dateLabel(JSON.parse(order.payload_json).delivery_date) : "";
    const messages: Record<Stage, string> = { new: "Заказ получен кухней.", accepted: `Заказ подтверждён ✅\nДоставка: ${deliveryDate} · во второй половине дня`, cooking: "Начали готовить ваш заказ 👨‍🍳", ready: "Ваш заказ упакован и готов к отправке 📦", delivering: "Заказ передан курьеру 🚗", completed: "Спасибо за заказ! Приятного аппетита ❤️", cancelled: `Заказ отменён. Причина: ${e.reason}` };
    try {
      await show(env, send, e.target_chat, `Заказ №${orderNumber(e.order_id)}\n${e.kind === "paid" ? `Оплата получена (${e.paid_method === "cash" ? "наличные" : "Revolut"}), спасибо!` : messages[e.stage]}`);
      await db.prepare("UPDATE bot_events SET delivered = 1 WHERE id = ?").bind(e.id).run();
      await db.prepare("UPDATE order_workflow SET customer_notice = 'connected' WHERE order_id = ? AND customer_chat = ?").bind(e.order_id, e.target_chat).run();
    } catch (error) {
      const blocked = error instanceof TelegramError && [400, 403].includes(error.code);
      if (blocked) await db.prepare("UPDATE bot_events SET delivered = 1 WHERE id = ?").bind(e.id).run();
      await db.prepare("UPDATE order_workflow SET customer_notice = ? WHERE order_id = ? AND customer_chat = ?").bind(blocked ? "blocked" : "failed", e.order_id, e.target_chat).run();
    }
    changed.add(e.order_id);
  }
  return changed;
}

export async function processReminders(env: Env, send: Sender, now: Date) {
  if (env.TELEGRAM_ENABLED !== "true" || !env.ORDERS_DB || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const db = env.ORDERS_DB;
  const changed = await flushEvents(env, send, now);
  for (const id of changed) { try { await refresh(env, send, id, now); } catch { /* Retry card rendering when opened. */ } }
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Nicosia", hour: "2-digit", hourCycle: "h23" }).format(now));
  for (const r of await rows(db)) {
    const debt = unpaid(r, now) && !r.unpaid_reminded;
    const waiting = r.stage === "new" && !r.new_reminded && r.created_at <= now.getTime() - 15 * 60_000 && hour >= 9 && hour < 20;
    if (!debt && !waiting) continue;
    const field = debt ? "unpaid_reminded" : "new_reminded";
    const claimed = await db.prepare(`UPDATE order_workflow SET ${field} = 1 WHERE order_id = ? AND ${field} = 0`).bind(r.order_id).run();
    if (!claimed.meta.changes) continue;
    try {
      await show(env, send, env.TELEGRAM_CHAT_ID, `${debt ? "⚠️ Оплата не подтверждена более 30 минут после получения" : "🆕 Заказ ждёт решения кухни более 15 минут"}\n№${orderNumber(r.order_id)} · ${money(JSON.parse(r.payload_json).total_minor)}`, keyboard([button("Открыть заказ", `o:${r.order_id}`)]));
      await refresh(env, send, r.order_id, now);
    } catch { await db.prepare(`UPDATE order_workflow SET ${field} = 0 WHERE order_id = ?`).bind(r.order_id).run(); }
  }
}

export async function handleTelegram(request: Request, env: Env, send: Sender, now: Date): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!env.TELEGRAM_WEBHOOK_SECRET || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TELEGRAM_WEBHOOK_SECRET) return new Response(null, { status: 403 });
  if (env.TELEGRAM_ENABLED !== "true" || !env.ORDERS_DB || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return new Response(null, { status: 503 });
  try {
    const raw = await request.text();
    if (raw.length > 32_768) return new Response(null, { status: 413 });
    const update = JSON.parse(raw);
    const cb = update.callback_query;
    const msg = cb?.message ?? update.message;
    if (!msg || msg.chat?.type !== "private") return new Response("ok");
    const chat = String(msg.chat.id);
    const user = String(cb?.from?.id ?? update.message?.from?.id);
    const db = env.ORDERS_DB;
    const owner = chat === env.TELEGRAM_CHAT_ID && user === env.TELEGRAM_CHAT_ID;
    if (cb) {
      try {
        await telegram(env, send, "answerCallbackQuery", { callback_query_id: cb.id, ...(!owner ? { text: "Это меню доступно только кухне.", show_alert: true } : {}) });
      } catch (error) {
        // A webhook retry can contain an already answered/expired callback.
        // The persisted revision below still makes its action safe to retry.
        if (!(error instanceof TelegramError) || error.code !== 400) throw error;
      }
      if (!owner) return new Response("ok");
    }
    const text = typeof update.message?.text === "string" ? update.message.text.trim() : "";
    if (!cb && /^\/start order_[a-f0-9]{32}$/.test(text)) {
      const token = text.slice("/start order_".length);
      const r = await db.prepare(select + " AND w.tracking_token = ?").bind(token).first<Row>();
      if (!r || owner) { await show(env, send, chat, owner ? "Откройте ссылку из клиентского Telegram-аккаунта. Меню кухни: /orders" : "Ссылка недействительна. Откройте кнопку отслеживания на странице оформленного заказа."); return new Response("ok"); }
      const claimed = await db.prepare("UPDATE order_workflow SET customer_chat = ?,customer_notice = 'connected' WHERE order_id = ? AND (customer_chat IS NULL OR customer_chat = ?)").bind(chat, r.order_id, chat).run();
      if (!claimed.meta.changes) await show(env, send, chat, "Уведомления этого заказа уже подключены к другому аккаунту. Свяжитесь с кухней.");
      else { await customerSummary(env, send, chat, (await getRow(db, r.order_id))!); await refresh(env, send, r.order_id, now); }
      return new Response("ok");
    }
    if (!owner) {
      const mine = (await db.prepare(select + " AND w.customer_chat = ? ORDER BY o.created_at DESC LIMIT 10").bind(chat).all<Row>()).results;
      if (!mine.length) await show(env, send, chat, "Чтобы получать статусы, оформите заказ на сайте и нажмите «Следить за заказом в Telegram» в подтверждении.");
      else for (const r of mine) await customerSummary(env, send, chat, r);
      return new Response("ok");
    }
    const s = await session(db, chat, now);
    if (!cb) {
      if (["/start", "/orders", "/today", "/menu", "/cancel"].includes(text)) {
        // Register on first use too, so existing webhook installations acquire the menu.
        try { await configureKitchenMenu(env, send); } catch { /* Menu setup must not block processing orders. */ }
        const date = text === "/orders" ? "all" : text === "/today" ? today(now) : s.selected_date;
        await db.prepare("UPDATE bot_sessions SET selected_date = ? WHERE chat_id = ?").bind(date, chat).run();
        await clearPending(db, chat); await menu(env, send, chat, date, now);
      }
      else if (s.pending_action && s.expires_at > now.getTime()) {
        if (s.pending_action === "date") {
          const date = parseDate(text);
          if (!date) { await show(env, send, chat, "Введите существующую дату в формате ДД.ММ.ГГГГ, например 15.12.2026."); return new Response("ok"); }
          await db.prepare("UPDATE bot_sessions SET selected_date = ? WHERE chat_id = ?").bind(date, chat).run();
          await clearPending(db, chat); await menu(env, send, chat, date, now);
        } else if (s.pending_action === "cancel") {
          if (!text || text.length > 120 || text.startsWith("/")) { await show(env, send, chat, "Введите текст от 1 до 120 символов или /cancel."); return new Response("ok"); }
          const changed = await db.prepare("UPDATE order_workflow SET stage = 'cancelled',cancellation_reason = ?,revision = revision + 1 WHERE order_id = ? AND stage NOT IN ('completed','cancelled') AND revision = ?")
            .bind(text, s.pending_order, s.pending_revision).run();
          await clearPending(db, chat);
          await show(env, send, chat, changed.meta.changes ? "Заказ отменён." : "Заказ уже изменён. Откройте актуальную карточку.");
          await flushEvents(env, send, now); await refresh(env, send, s.pending_order!, now);
        } else {
          // A pre-upgrade prompt for delivery time must not become a cancellation.
          await clearPending(db, chat);
          await show(env, send, chat, "Время больше не нужно вводить. Нажмите «Принять» в карточке — доставка во второй половине дня.");
          if (s.pending_order) await refresh(env, send, s.pending_order, now);
        }
      } else { await clearPending(db, chat); await menu(env, send, chat, s.selected_date, now); }
    } else {
      const data = String(cb.data ?? ""); const parts = data.split(":"); const message = msg.message_id;
      // Navigation always cancels an unfinished text prompt.
      await clearPending(db, chat);
      if (data === "menu" || data === "today" || data === "all") {
        const date = data === "all" ? "all" : data === "today" ? today(now) : s.selected_date;
        await db.prepare("UPDATE bot_sessions SET selected_date = ? WHERE chat_id = ?").bind(date, chat).run();
        await menu(env, send, chat, date, now, message);
      } else if (parts[0] === "dates" && validDate(parts[1])) await dates(env, send, chat, parts[1], now, message);
      else if (parts[0] === "date" && validDate(parts[1])) {
        await db.prepare("UPDATE bot_sessions SET selected_date = ? WHERE chat_id = ?").bind(parts[1], chat).run();
        await menu(env, send, chat, parts[1], now, message);
      } else if (data === "custom_date") await prompt(env, send, chat, "date", "Введите дату: ДД.ММ.ГГГГ. Например, 15.12.2026.", now);
      else if (parts[0] === "list" && /^\d{1,5}$/.test(parts[2])) await orderList(env, send, chat, s.selected_date, parts[1], Number(parts[2]), now, message);
      else if (["o", "q", "s", "p"].includes(parts[0])) {
        const r = await getRow(db, parts[1]);
        if (!r) { await show(env, send, chat, "Заказ не найден."); return new Response("ok"); }
        if (parts[0] === "o") await show(env, send, chat, card(r, now), kitchenKeyboard(r), message);
        else if (parts[0] === "q") {
          const o = JSON.parse(r.payload_json) as CheckoutRequest;
          await show(env, send, chat, `При необходимости уточните детали заказа у клиента: ${o.customer.name}\n${o.customer.contact.value}\n${deliveryTimeNote}. Заказ остаётся в текущем статусе.`, keyboard([button("← К заказу", `o:${r.order_id}`)]));
        } else if (Number(parts[2]) !== r.revision) { await show(env, send, chat, "Карточка устарела. Показываю актуальный заказ."); await refresh(env, send, r.order_id, now, message); }
        else if (parts[0] === "s" && parts[3] === "cancelled" && !["completed", "cancelled"].includes(r.stage)) await prompt(env, send, chat, "cancel", "Укажите причину отмены. Она будет отправлена клиенту, если уведомления подключены.", now, r);
        else {
          if (parts[0] === "s" && next[r.stage] === parts[3]) {
            await db.prepare("UPDATE order_workflow SET stage = ?,agreed_time = ?,received_at = CASE WHEN ? = 'completed' THEN ? ELSE received_at END,revision = revision + 1 WHERE order_id = ? AND revision = ?")
              .bind(parts[3], deliveryTimeNote, parts[3], now.getTime(), r.order_id, r.revision).run();
          } else if (parts[0] === "p" && r.stage === "completed" && !r.paid_method && ["cash", "revolut"].includes(parts[3])) {
            await db.prepare("UPDATE order_workflow SET paid_method = ?,paid_at = ?,revision = revision + 1 WHERE order_id = ? AND revision = ? AND paid_method IS NULL")
              .bind(parts[3], now.getTime(), r.order_id, r.revision).run();
          }
          await flushEvents(env, send, now); await refresh(env, send, r.order_id, now, message);
        }
      }
    }
    return new Response("ok");
  } catch {
    // Do not log tokens, updates, contacts or API response bodies. Telegram retries 5xx.
    return new Response("Temporarily unavailable", { status: 503 });
  }
}
