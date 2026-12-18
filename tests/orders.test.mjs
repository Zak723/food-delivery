import assert from "node:assert/strict";
import { orderNumber } from "../assets/lib/order-number.ts";
import { resolveZone, hasAddressDetails } from "../assets/lib/delivery.ts";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createWorker } from "../server/worker.ts";
import { localDatabase } from "../server/local-database.ts";
import { configureKitchenMenu, kitchenOrderText } from "../server/telegram-workflow.ts";

const menu = JSON.parse(readFileSync(new URL("../output/menu_delivery/menu.json", import.meta.url), "utf8"));
const product = menu.products[0], variant = product.variants[0];
function order() {
  return {
    customer: { name: " Анна ", contact: { type: "telegram", value: "guest_customer" } },
    items: [{ variant_id: variant.id, quantity: 2, price_minor: 1, product_name: "Подмена названия", notes: " Без лука " }],
    address: "Ларнака, Main 5", delivery_date: "2026-12-05", payment: "cash",
    turnstile_token: "valid-test-token",
    courier_instructions: "Вход со двора", wishes: "Спасибо!", total_minor: variant.price_minor * 2 + 400,
    chat_id: "НЕ ДОЛЖНО ИСПОЛЬЗОВАТЬСЯ",
  };
}
function fixture(t, telegramFetch, options = {}) {
  const { database, close } = localDatabase(":memory:");
  t.after(close);
  const calls = [];
  const verifications = [];
  let time = new Date("2026-12-02T10:00:00Z");
  const worker = createWorker({
    now: () => time,
    turnstileFetch: async (url, init) => {
      verifications.push({ url, body: JSON.parse(init.body) });
      return options.verify ? options.verify(verifications.length) : Response.json({ success: true, hostname: "food.example", action: "checkout" });
    },
    telegramFetch: async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return telegramFetch ? telegramFetch(calls.length) : Response.json({ ok: true, result: { message_id: 42 } });
    },
  });
  const env = {
    TELEGRAM_ENABLED: "true", TELEGRAM_BOT_TOKEN: "123:test-token", TELEGRAM_CHAT_ID: "12345",
    TELEGRAM_WEBHOOK_SECRET: "local-test-webhook-secret",
    TURNSTILE_SITE_KEY: "production-site-key", TURNSTILE_SECRET_KEY: "production-secret-key", TURNSTILE_HOSTNAMES: "food.example",
    ORDERS_DB: database,
    ASSETS: { async fetch() { return Response.json(menu); } },
  };
  async function send(input = order(), key = crypto.randomUUID(), headers = {}, options = {}) {
    return worker.fetch(new Request("https://food.example/api/orders", {
      method: "POST",
      headers: { Origin: "https://food.example", "Content-Type": "application/json", "Idempotency-Key": key, "CF-Connecting-IP": "192.0.2.1", ...headers },
      body: JSON.stringify(input), ...options,
    }), env);
  }
  return { send, env, calls, worker, database, verifications, advance(ms) { time = new Date(time.getTime() + ms); } };
}
test("village addresses use the nearest delivery city and preserve address details", async t => {
  const cases = [
    ["Кити, Main 5", "Ларнака", 400],
    ["Kiti, Main 5", "Ларнака", 400],
    ["Κίτι, Main 5", "Ларнака", 400],
    ["Ороклини, Main 5", "Ларнака", 400],
    ["Пейя, Main 5", "Пафос", 500],
    ["Эрими, Main 5", "Лимассол", 500],
    ["Тсери, Main 5", "Никосия", 400],
  ];
  for (const [address, city, fee] of cases) await t.test(address, async t => {
    const f = fixture(t);
    const input = { ...order(), address, city: "Подмена города", delivery_fee_minor: 1,
      total_minor: variant.price_minor * 2 + fee };
    const response = await f.send(input);
    assert.equal(response.status, 201);
    const receipt = await response.json();
    const saved = await f.database.prepare("SELECT payload_json FROM orders WHERE id = ?").bind(receipt.id).first();
    const savedOrder = JSON.parse(saved.payload_json);
    assert.equal(savedOrder.city, city);
    assert.equal(savedOrder.address, address);
    assert.equal(savedOrder.delivery_fee_minor, fee);
    assert.equal(f.calls[0].body.text.includes(`Город: ${city}`), true);
  });
});

test("unknown, conflicting and incomplete village addresses cannot select an arbitrary tariff", async t => {
  const zones = menu.service.delivery_zones;
  for (const address of ["Unknown village, Main 5", "Kitimat, Main 5", "Кити и Никосия, Main 5", "Ливадия, Main 5"])
    assert.equal(resolveZone(address, zones), null, address);
  assert.equal(resolveZone("Ливадия, Ларнака, Main 5", zones)?.city, "Ларнака");
  assert.equal(resolveZone("Larnaca, Main 5", zones)?.city, "Ларнака");
  assert.equal(resolveZone("Λάρνακα, Main 5", zones)?.city, "Ларнака");
  for (const address of ["Кити", "деревня Кити", "Кити, Ларнака", "Ларнака"])
    assert.equal(hasAddressDetails(address), false, address);
  const f = fixture(t);
  for (const address of ["Кити", "Кити, Никосия, Main 5", "Unknown village, Main 5"])
    assert.equal((await f.send({ ...order(), address })).status, 400);
  assert.equal(f.calls.length, 0);
});

test("test notification uses menu prices/names, stored order and configured recipient", async t => {
  const { send, calls, database } = fixture(t);
  const response = await send();
  assert.equal(response.status, 201);
  const result = await response.json();
  assert.equal(result.test, true);
  assert.equal(result.status, "sent");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.chat_id, "12345");
  assert.match(calls[0].body.text, /ТЕСТОВЫЙ ЗАКАЗ/);
  assert.match(calls[0].body.text, /Контакт: @guest_customer/);
  assert.match(calls[0].body.text, /Ларнака, Main 5/);
  assert.equal(calls[0].body.text.includes(product.name), true);
  assert.equal(calls[0].body.text.includes("Подмена названия"), false);
  const saved = await database.prepare("SELECT * FROM orders WHERE id = ?").bind(result.id).first();
  assert.equal(saved.status, "sent");
  assert.equal(saved.telegram_message_id, 42);
  assert.equal(JSON.parse(saved.payload_json).items[0].price_minor, variant.price_minor);
});
test("orders accept an empty or omitted name and show a fallback to the kitchen", async t => {
  for (const name of ["", "   ", undefined]) {
    const f = fixture(t);
    const input = order();
    input.customer.name = name;
    const response = await f.send(input);
    assert.equal(response.status, 201);
    const result = await response.json();
    assert.match(f.calls[0].body.text, /Имя клиента: Не указано/);
    const saved = await f.database.prepare("SELECT payload_json FROM orders WHERE id = ?").bind(result.id).first();
    assert.equal(JSON.parse(saved.payload_json).customer.name, "");
  }
});

test("configuration, same-origin and protocol checks happen before notification", async t => {
  const f = fixture(t);
  f.env.TELEGRAM_ENABLED = "false";
  assert.equal((await f.send()).status, 503);
  f.env.TELEGRAM_ENABLED = "true";
  assert.equal((await f.send(order(), undefined, { Origin: "https://foreign.example" })).status, 403);
  assert.equal((await f.send(order(), undefined, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await f.send(order(), undefined, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await f.send(order(), "invalid-key")).status, 400);
  assert.equal((await f.send(order(), undefined, {}, { body: "{" })).status, 400);
  assert.equal((await f.send(order(), undefined, {}, { body: "x".repeat(33000) })).status, 413);
  f.env.TELEGRAM_CHAT_ID = "@not-a-private-chat";
  assert.equal((await f.send()).status, 503);
  assert.equal(f.calls.length, 0);
});
test("invalid quantities, contacts, address, dates, payment and totals cannot send", async t => {
  const f = fixture(t);
  const cases = [
    input => input.customer.name = "x".repeat(81),
    input => input.customer.name = 123,
    input => input.customer.contact.value = "not a contact",
    input => input.address = "Ларнака",
    input => input.address = "Ларнака и Никосия, Main 5",
    input => input.delivery_date = "2026-12-02",
    input => input.delivery_date = "2026-12-08",
    input => input.payment = "paid",
    input => input.items = [],
    input => input.items[0].variant_id = "unknown",
    input => input.items[0].quantity = -1,
    input => input.items[0].quantity = 0.5,
    input => input.items[0].quantity = 100,
    input => input.items[0].notes = "x".repeat(301),
  ];
  for (const change of cases) {
    const input = order(); change(input);
    assert.equal((await f.send(input, undefined, { "CF-Connecting-IP": crypto.randomUUID() })).status, 400);
  }
  const input = order(); input.total_minor = 1;
  const response = await f.send(input);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "price_changed");
  assert.equal(f.calls.length, 0);
});
test("contact markup and control characters are rejected before storing or notifying", async t => {
  const f = fixture(t);
  for (const contact of [
    '<script>alert(1)</script>', '<b>@guest_customer</b>',
    ...['<', '>', '"', "'", '`', '&', '\n', '\r', '\t', '\u0000', '\u200b', '\u202e', '\u2028', '\u2029'].map(char => '+35799' + char + '123456'),
  ]) {
    const input = order(); input.customer.contact.value = contact;
    const response = await f.send(input, undefined, { 'CF-Connecting-IP': crypto.randomUUID() });
    assert.equal(response.status, 400, JSON.stringify(contact));
    assert.equal((await response.json()).error, 'invalid_contact');
  }
  assert.equal(f.calls.length, 0);
  assert.equal((await f.database.prepare('SELECT COUNT(*) AS count FROM orders').first()).count, 0);
});

test("same key and simultaneous retries deliver once; changed order is rejected", async t => {
  const f = fixture(t, async () => {
    await new Promise(resolve => setTimeout(resolve, 15));
    return Response.json({ ok: true, result: { message_id: 5 } });
  });
  const key = crypto.randomUUID();
  const responses = await Promise.all([f.send(order(), key), f.send(order(), key)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 409]);
  assert.equal(f.calls.length, 1);
  assert.equal((await f.send(order(), key)).status, 200);
  const different = order(); different.wishes = "Соус отдельно";
  assert.equal((await f.send(different, key)).status, 409);
  assert.equal(f.calls.length, 1);
});
test("lost Telegram response never triggers automatic duplicate delivery", async t => {
  const f = fixture(t, async () => { throw new Error("network interrupted"); });
  const key = crypto.randomUUID();
  assert.equal((await f.send(order(), key)).status, 502);
  const retry = await f.send(order(), key);
  assert.equal(retry.status, 409);
  assert.equal((await retry.json()).error, "delivery_unknown");
  assert.equal(f.calls.length, 1);
  assert.equal((await f.database.prepare("SELECT status FROM orders").first()).status, "uncertain");
});
test("explicit Telegram rejection can be retried; success only after acknowledgement", async t => {
  const f = fixture(t, async count => count === 1
    ? Response.json({ ok: false }, { status: 403 })
    : Response.json({ ok: true, result: { message_id: 8 } }));
  const key = crypto.randomUUID();
  assert.equal((await f.send(order(), key)).status, 502);
  assert.equal((await f.send(order(), key)).status, 201);
  assert.equal(f.calls.length, 2);
});
test("Telegram server errors or malformed success replies remain uncertain", async t => {
  for (const telegramFetch of [
    async () => Response.json({ ok: false }, { status: 500 }),
    async () => Response.json({ ok: true }),
  ]) {
    const f = fixture(t, telegramFetch);
    const key = crypto.randomUUID();
    assert.equal((await f.send(order(), key)).status, 502);
    assert.equal((await f.send(order(), key)).status, 409);
    assert.equal(f.calls.length, 1);
  }
});
test("rate limit blocks new requests but permits reading an already sent result", async t => {
  const f = fixture(t);
  const firstKey = crypto.randomUUID();
  assert.equal((await f.send(order(), firstKey)).status, 201);
  for (let i = 0; i < 9; i++) {
    const input = order(); input.customer.contact.value = "guest_customer" + i;
    assert.equal((await f.send(input)).status, 201);
  }
  assert.equal((await f.send()).status, 429);
  assert.equal((await f.send(order(), firstKey)).status, 200);
  assert.equal(f.calls.length, 10);
});
test("storage failures do not send anything or expose internal errors", async t => {
  const f = fixture(t);
  f.env.ORDERS_DB = { prepare() { throw new Error("private internal detail"); } };
  const response = await f.send();
  assert.equal(response.status, 503);
  assert.equal((await response.text()).includes("private internal detail"), false);
  assert.equal(f.calls.length, 0);
});

test("Turnstile config exposes only public key and fails closed for missing or test production keys", async t => {
  const f = fixture(t);
  const config = () => f.worker.fetch(new Request("https://food.example/api/order-config"), f.env);
  assert.deepEqual(await (await config()).json(), { siteKey: "production-site-key" });
  delete f.env.TURNSTILE_SECRET_KEY;
  assert.equal((await config()).status, 503);
  assert.equal((await f.send()).status, 503);
  f.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
  f.env.TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
  assert.equal((await config()).status, 503);
  assert.equal((await f.send()).status, 503);
  f.env.TURNSTILE_SECRET_KEY = "production-secret-key";
  f.env.TURNSTILE_SITE_KEY = "production-site-key";
  f.env.TURNSTILE_HOSTNAMES = "other.example";
  assert.equal((await f.send()).status, 503);
  assert.equal(f.calls.length, 0);
});

test("missing, invalid, expired or wrongly scoped Turnstile cannot create an order", async t => {
  const f = fixture(t);
  for (const token of [undefined, "", 42, "x".repeat(2049)]) {
    const input = order(); input.turnstile_token = token;
    assert.equal((await f.send(input)).status, 403);
  }
  assert.equal(f.verifications.length, 0);
  for (const result of [
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { success: true, hostname: "other.example", action: "checkout" },
    { success: true, hostname: "food.example", action: "login" },
    { success: true },
  ]) {
    const bad = fixture(t, null, { verify: () => Response.json(result) });
    assert.equal((await bad.send()).status, 403);
    assert.equal(bad.calls.length, 0);
    assert.equal(await bad.database.prepare("SELECT id FROM orders").first(), null);
  }
  assert.equal(f.calls.length, 0);
  const good = fixture(t);
  await good.send();
  assert.equal(good.verifications[0].url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  assert.deepEqual(good.verifications[0].body, { secret: "production-secret-key", response: "valid-test-token", remoteip: "192.0.2.1" });
  assert.equal((await good.database.prepare("SELECT payload_json FROM orders").first()).payload_json.includes("valid-test-token"), false);
});

test("Turnstile outage does not send, store an order, leak secrets or consume contact allowance", async t => {
  for (const verify of [() => { throw new Error("private-secret"); }, () => new Response("broken", { status: 500 }), () => new Response("not json")]) {
    const f = fixture(t, null, { verify });
    const response = await f.send();
    assert.equal(response.status, 503);
    assert.equal((await response.text()).includes("private-secret"), false);
    assert.equal(f.calls.length, 0);
    assert.equal(await f.database.prepare("SELECT id FROM orders").first(), null);
    assert.equal(await f.database.prepare("SELECT id FROM order_attempts WHERE scope LIKE 'contact:%'").first(), null);
  }
});

test("dummy keys work only with explicitly trusted local adapter and never on public hosts", async t => {
  const f = fixture(t);
  f.env.TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
  f.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
  const localWorker = createWorker({
    allowLocalTestKeys: true,
    now: () => new Date("2026-12-02T10:00:00Z"),
    turnstileFetch: async () => Response.json({ success: true, hostname: "example.com" }),
    telegramFetch: async () => Response.json({ ok: true, result: { message_id: 1 } }),
  });
  assert.equal((await localWorker.fetch(new Request("https://food.example/api/order-config"), f.env)).status, 503);
  assert.equal((await f.worker.fetch(new Request("http://127.0.0.1/api/order-config"), f.env)).status, 503);
  assert.equal((await localWorker.fetch(new Request("http://127.0.0.1/api/order-config"), f.env)).status, 200);
  assert.equal((await localWorker.fetch(new Request("http://127.0.0.1/api/orders", {
    method: "POST", headers: { Origin: "http://127.0.0.1", "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify(order()),
  }), f.env)).status, 201);
});

test("contact limit is rolling, normalized and independent of IP; duplicate does not consume it", async t => {
  const f = fixture(t);
  let firstId;
  for (let i = 0; i < 3; i++) {
    const input = order(); input.wishes = "Заказ " + i;
    input.customer.contact.value = i === 1 ? "https://t.me/Guest_Customer/" : "@guest_customer";
    const response = await f.send(input, undefined, { "CF-Connecting-IP": "192.0.2." + (i + 1) });
    assert.equal(response.status, 201);
    if (!i) firstId = (await response.json()).id;
    f.advance(60_000);
  }
  const blocked = await f.send(order(), undefined, { "CF-Connecting-IP": "192.0.2.100" });
  assert.equal(blocked.status, 429);
  const duplicate = order(); duplicate.wishes = "Заказ 2";
  const response = await f.send(duplicate);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).duplicate, true);
  assert.equal(f.calls.length, 3);
  f.advance(720_001); // oldest attempt has now left the rolling 15-minute window
  assert.equal((await f.send()).status, 201);
  assert.equal(f.calls.length, 4);
  assert.ok(firstId);
});

test("phone contact limit cannot be bypassed with +, 00 or punctuation", async t => {
  const f = fixture(t);
  for (const [i, phone] of ["+357 (99) 123-456", "0035799123456", "35799123456"].entries()) {
    const input = order(); input.customer.contact.value = phone; input.wishes = String(i);
    assert.equal((await f.send(input)).status, 201);
  }
  const input = order(); input.customer.contact.value = "+35799123456";
  assert.equal((await f.send(input)).status, 429);
  assert.equal(f.calls.length, 3);
});

test("contact cap remains atomic when four distinct orders arrive together", async t => {
  const f = fixture(t);
  const responses = await Promise.all(Array.from({ length: 4 }, (_, i) => {
    const input = order(); input.wishes = String(i);
    return f.send(input, undefined, { "CF-Connecting-IP": "192.0.2." + i });
  }));
  assert.deepEqual(responses.map(r => r.status).sort(), [201, 201, 201, 429]);
  assert.equal(f.calls.length, 3);
});

test("identical order after reload/new key returns original receipt; window expires", async t => {
  const f = fixture(t);
  const original = await (await f.send()).json();
  const same = order(); same.customer.contact.value = "https://t.me/GUEST_CUSTOMER";
  same.address = "ЛАРНАКА,  Main 5";
  same.turnstile_token = "new-token-after-reload";
  const duplicate = await f.send(same);
  assert.equal(duplicate.status, 200);
  const result = await duplicate.json();
  assert.equal(result.id, original.id);
  assert.equal(result.duplicate, true);
  assert.equal(result.order.address, "Ларнака, Main 5");
  assert.equal(typeof result.created_at, "number");
  assert.equal(f.calls.length, 1);
  const changed = order(); changed.payment = "revolut";
  assert.equal((await f.send(changed)).status, 201);
  f.advance(120_001);
  assert.equal((await f.send()).status, 201);
  assert.equal(f.calls.length, 3);
});

test("order line order/grouping cannot bypass duplicate guard", async t => {
  const f = fixture(t);
  const input = order();
  input.items = [{ ...input.items[0], quantity: 1 }, { ...input.items[0], quantity: 1 }];
  assert.equal((await f.send(input)).status, 201);
  assert.equal((await f.send()).status, 200);
  assert.equal(f.calls.length, 1);
});

test("concurrent new keys for identical orders cannot send twice", async t => {
  const f = fixture(t, async () => {
    await new Promise(resolve => setTimeout(resolve, 15));
    return Response.json({ ok: true, result: { message_id: 7 } });
  });
  const results = await Promise.all([f.send(), f.send()]);
  assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
  assert.equal(f.calls.length, 1);
  assert.equal((await f.send()).status, 200);
});

test("uncertain delivery remains guarded across new keys, explicit rejection allows retry", async t => {
  const uncertain = fixture(t, () => { throw new Error("lost response"); });
  assert.equal((await uncertain.send()).status, 502);
  const retry = await uncertain.send();
  assert.equal(retry.status, 409);
  assert.equal((await retry.json()).error, "delivery_unknown");
  assert.equal(uncertain.calls.length, 1);
  const rejected = fixture(t, count => count === 1 ? Response.json({ ok: false }, { status: 403 }) : Response.json({ ok: true, result: { message_id: 7 } }));
  assert.equal((await rejected.send()).status, 502);
  assert.equal((await rejected.send()).status, 201);
  assert.equal(rejected.calls.length, 2);
});

test("IP allowance uses a rolling window and counts failed verification", async t => {
  const f = fixture(t);
  const invalid = order(); delete invalid.turnstile_token;
  for (let i = 0; i < 10; i++) assert.equal((await f.send(invalid)).status, 403);
  f.advance(599_999);
  assert.equal((await f.send(invalid)).status, 429);
  f.advance(2);
  assert.equal((await f.send()).status, 201);
  assert.equal(f.calls.length, 1);
});

async function webhook(f, { text, data, chat = "12345", user = chat, type = "private", secret = f.env.TELEGRAM_WEBHOOK_SECRET, message = 42 } = {}) {
  const msg = { message_id: message, chat: { id: Number(chat), type }, from: { id: Number(user) }, text };
  return f.worker.fetch(new Request("https://food.example/api/telegram/webhook", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
    body: JSON.stringify(data ? { update_id: 1, callback_query: { id: crypto.randomUUID(), from: { id: Number(user) }, message: msg, data } } : { update_id: 1, message: msg }),
  }), f.env);
}
const workflow = (f, id) => f.database.prepare("SELECT * FROM order_workflow WHERE order_id = ?").bind(id).first();
async function action(f, id, stage) {
  const w = await workflow(f, id);
  assert.equal((await webhook(f, { data: `s:${id}:${w.revision}:${stage}` })).status, 200);
}
async function complete(f, id) {
  await action(f, id, "accepted");
  for (const stage of ["cooking", "ready", "delivering", "completed"]) await action(f, id, stage);
}

test("tracking link is stable on retries, unguessable and bound to one private customer", async t => {
  const f = fixture(t);
  const key = crypto.randomUUID();
  const receipt = await (await f.send(order(), key)).json();
  assert.match(receipt.tracking_url, /^https:\/\/t.me\/TestZakharFoodBot\?start=order_[a-f0-9]{32}$/);
  assert.equal((await (await f.send(order(), key)).json()).tracking_url, receipt.tracking_url);
  const command = "/start " + new URL(receipt.tracking_url).searchParams.get("start");
  assert.equal((await webhook(f, { text: command, chat: "20001" })).status, 200);
  assert.equal((await workflow(f, receipt.id)).customer_chat, "20001");
  await webhook(f, { text: command, chat: "20002" });
  assert.equal((await workflow(f, receipt.id)).customer_chat, "20001");
  assert.match(f.calls.at(-1).body.text, /другому аккаунту/);
  await webhook(f, { text: command, chat: "20001" });
  assert.equal((await workflow(f, receipt.id)).customer_notice, "connected");
  assert.equal(f.calls.some(c => c.body.chat_id === "20001" && c.body.text?.includes("Уведомления подключены")), true);
  await webhook(f, { text: "/start order_" + "0".repeat(32), chat: "20003" });
  assert.match(f.calls.at(-1).body.text, /Ссылка недействительна/);
});

test("webhook and kitchen actions reject forged secrets, customer callbacks and non-private chats", async t => {
  const f = fixture(t);
  const receipt = await (await f.send()).json();
  const data = `s:${receipt.id}:0:accepted`;
  assert.equal((await webhook(f, { data, secret: "wrong" })).status, 403);
  await webhook(f, { data, chat: "20001" });
  await webhook(f, { data, user: "20001" });
  await webhook(f, { data, type: "group" });
  assert.equal((await workflow(f, receipt.id)).stage, "new");
  assert.equal(await f.database.prepare("SELECT * FROM bot_sessions").first(), null);
  await webhook(f, { text: "/orders", chat: "20001" });
  assert.equal(f.calls.at(-1).body.text.includes("Ларнака, Main"), false);
});

test("full workflow notifies customer once per transition; completion starts 30-minute unpaid timer", async t => {
  const f = fixture(t);
  const receipt = await (await f.send()).json();
  await webhook(f, { text: "/start " + new URL(receipt.tracking_url).searchParams.get("start"), chat: "20001" });
  // Illegal jump cannot bypass preparation.
  await action(f, receipt.id, "completed");
  assert.equal((await workflow(f, receipt.id)).stage, "new");
  await complete(f, receipt.id);
  let w = await workflow(f, receipt.id);
  assert.equal(w.stage, "completed");
  assert.equal(w.received_at, Date.parse("2026-12-02T10:00:00Z"));
  const notices = f.calls.filter(c => c.body.chat_id === "20001" && c.body.text?.startsWith("Заказ №"));
  assert.equal(notices.length, 5);
  assert.match(notices[0].body.text, /Доставка: .*5 декабря/);
  assert.doesNotMatch(notices[0].body.text, /во второй половине дня/);
  const before = f.calls.length;
  await webhook(f, { data: `s:${receipt.id}:4:completed` }); // stale, cannot notify twice/reset timer
  assert.equal(f.calls.filter(c => c.body.chat_id === "20001" && c.body.text?.startsWith("Заказ №")).length, 5);
  assert.equal((await workflow(f, receipt.id)).received_at, w.received_at);
  f.advance(30 * 60_000 - 1);
  await f.worker.scheduled(null, f.env);
  assert.equal((await workflow(f, receipt.id)).unpaid_reminded, 0);
  f.advance(1);
  await f.worker.scheduled(null, f.env);
  w = await workflow(f, receipt.id);
  assert.equal(w.unpaid_reminded, 1);
  assert.equal(f.calls.slice(before).filter(c => c.body.text?.includes("⚠️ Оплата не подтверждена более 30 минут")).length, 1);
  await f.worker.scheduled(null, f.env);
  assert.equal(f.calls.slice(before).filter(c => c.body.text?.includes("⚠️ Оплата не подтверждена более 30 минут")).length, 1);
  // It is a kitchen reminder, never a customer debt message.
  assert.equal(f.calls.filter(c => c.body.chat_id === "20001" && c.body.text?.includes("30 минут")).length, 0);
  await webhook(f, { data: "list:unpaid:0" });
  assert.match(f.calls.at(-1).body.text, /все даты/);
  assert.equal(f.calls.at(-1).body.reply_markup.inline_keyboard[0][0].callback_data, `o:${receipt.id}`);
  await webhook(f, { data: `p:${receipt.id}:${w.revision}:revolut` });
  assert.equal((await workflow(f, receipt.id)).paid_method, "revolut");
  assert.equal((await workflow(f, receipt.id)).paid_at, Date.parse("2026-12-02T10:30:00Z"));
  assert.equal(f.calls.filter(c => c.body.chat_id === "20001" && c.body.text?.includes("Оплата получена (Revolut)")).length, 1);
  await webhook(f, { data: `p:${receipt.id}:${w.revision}:cash` });
  assert.equal((await workflow(f, receipt.id)).paid_method, "revolut");
  await webhook(f, { data: "list:unpaid:0" });
  assert.match(f.calls.at(-1).body.text, /Заказов нет/);
});

test("cash payment before deadline prevents unpaid notification, duplicate click cannot overwrite it", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await webhook(f, { text: "/orders" });
  await complete(f, receipt.id);
  const w = await workflow(f, receipt.id);
  await webhook(f, { data: `p:${receipt.id}:${w.revision}:cash` });
  f.advance(31 * 60_000);
  await f.worker.scheduled(null, f.env);
  assert.equal((await workflow(f, receipt.id)).paid_method, "cash");
  assert.equal((await workflow(f, receipt.id)).unpaid_reminded, 0);
  assert.equal(f.calls.filter(c => c.body.text?.includes("⚠️ Оплата не подтверждена более 30 минут")).length, 0);
});

test("kitchen date picker validates custom dates and retains selected date across navigation", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await webhook(f, { text: "/orders" });
  await webhook(f, { data: "dates:2026-12-02" });
  const buttons = f.calls.at(-1).body.reply_markup.inline_keyboard.flat();
  assert.equal(buttons.some(b => b.callback_data === "date:2026-12-05" && b.text.includes("(1)")), true);
  await webhook(f, { data: "custom_date" });
  await webhook(f, { text: "31.02.2026" });
  assert.match(f.calls.at(-1).body.text, /существующую дату/);
  await webhook(f, { text: "05.12.2026" });
  let s = await f.database.prepare("SELECT * FROM bot_sessions WHERE chat_id = '12345'").first();
  assert.equal(s.selected_date, "2026-12-05");
  await action(f, receipt.id, "accepted");
  await webhook(f, { data: "list:accepted:0" });
  assert.equal(f.calls.at(-1).body.reply_markup.inline_keyboard[0][0].callback_data, `o:${receipt.id}`);
  await webhook(f, { data: "menu" });
  assert.match(f.calls.at(-1).body.text, /5 декабря/);
  await webhook(f, { data: "today" });
  await webhook(f, { data: "list:accepted:0" });
  assert.match(f.calls.at(-1).body.text, /Заказов нет/);
  // New preorders are visible regardless of selected day.
  const second = order(); second.wishes = "Второй заказ";
  const r2 = await (await f.send(second)).json();
  await webhook(f, { data: "list:new:0" });
  assert.equal(f.calls.at(-1).body.reply_markup.inline_keyboard[0][0].callback_data, `o:${r2.id}`);
});

test("cancellation requires reason, persists it and notifies subscribed customer", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await webhook(f, { text: "/start " + new URL(receipt.tracking_url).searchParams.get("start"), chat: "20001" });
  await action(f, receipt.id, "cancelled");
  assert.equal((await workflow(f, receipt.id)).stage, "new");
  await webhook(f, { text: "Нет продуктов на выбранную дату" });
  assert.equal((await workflow(f, receipt.id)).stage, "cancelled");
  assert.equal((await workflow(f, receipt.id)).cancellation_reason, "Нет продуктов на выбранную дату");
  assert.equal(f.calls.some(c => c.body.chat_id === "20001" && c.body.text?.includes("Причина: Нет продуктов")), true);
  await action(f, receipt.id, "cooking");
  assert.equal((await workflow(f, receipt.id)).stage, "cancelled");
});

test("client notification failures preserve kitchen status and are retried durably", async t => {
  let fail = false;
  const f = fixture(t);
  const original = f.worker; // use a second handler with same DB to simulate upstream outage
  const receipt = await (await f.send()).json();
  await webhook(f, { text: "/start " + new URL(receipt.tracking_url).searchParams.get("start"), chat: "20001" });
  f.worker = createWorker({ now: () => new Date("2026-12-02T10:00:00Z"), telegramFetch: async (url, init) => {
    const body = JSON.parse(init.body);
    if (fail && body.chat_id === "20001") return Response.json({ ok: false, error_code: 500 }, { status: 500 });
    return Response.json({ ok: true, result: { message_id: 42 } });
  } });
  fail = true;
  await action(f, receipt.id, "accepted");
  assert.equal((await workflow(f, receipt.id)).stage, "accepted");
  assert.equal((await workflow(f, receipt.id)).customer_notice, "failed");
  assert.equal((await f.database.prepare("SELECT delivered FROM bot_events").first()).delivered, 0);
  fail = false;
  await f.database.prepare("UPDATE bot_events SET retry_at = 0").run();
  await f.worker.scheduled(null, f.env);
  assert.equal((await f.database.prepare("SELECT delivered FROM bot_events").first()).delivered, 1);
  assert.equal((await workflow(f, receipt.id)).customer_notice, "connected");
  f.worker = original;
});

test("new-order reminder is once after 15 minutes; time zone uses Cyprus day", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  f.advance(15 * 60_000 - 1); await f.worker.scheduled(null, f.env);
  assert.equal((await workflow(f, receipt.id)).new_reminded, 0);
  f.advance(1); await f.worker.scheduled(null, f.env); await f.worker.scheduled(null, f.env);
  assert.equal(f.calls.filter(c => c.body.text?.includes("ждёт решения кухни более 15 минут")).length, 1);
  // UTC evening is already tomorrow in Cyprus.
  f.advance(13 * 60 * 60_000); await webhook(f, { data: "today" });
  assert.equal((await f.database.prepare("SELECT selected_date FROM bot_sessions").first()).selected_date, "2026-12-03");
});

test("delayed notifications retain event order; blocked customer does not break kitchen workflow", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await webhook(f, { text: "/start " + new URL(receipt.tracking_url).searchParams.get("start"), chat: "20001" });
  let code = 500;
  const sent = [];
  f.worker = createWorker({ now: () => new Date("2026-12-02T10:00:00Z"), telegramFetch: async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.chat_id === "20001") {
      sent.push(body.text);
      if (code) return Response.json({ ok: false, error_code: code }, { status: code });
    }
    return Response.json({ ok: true, result: { message_id: 42 } });
  } });
  await action(f, receipt.id, "accepted");
  await action(f, receipt.id, "cooking");
  assert.equal(sent.length, 1); // acceptance failed, cooking must wait
  code = 0;
  await f.database.prepare("UPDATE bot_events SET retry_at = 0").run();
  await f.worker.scheduled(null, f.env);
  assert.match(sent[1], /Заказ подтверждён/);
  assert.match(sent[2], /Начали готовить/);
  code = 403;
  await action(f, receipt.id, "ready");
  assert.equal((await workflow(f, receipt.id)).stage, "ready");
  assert.equal((await workflow(f, receipt.id)).customer_notice, "blocked");
  assert.equal((await f.database.prepare("SELECT COUNT(*) AS n FROM bot_events WHERE delivered = 0").first()).n, 0);
});

test("expired cancellation prompts and menu back do not cancel orders", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await action(f, receipt.id, "cancelled");
  f.advance(16 * 60_000);
  await webhook(f, { text: "Отмена клиентом" });
  assert.equal((await workflow(f, receipt.id)).stage, "new");
  await action(f, receipt.id, "cancelled");
  await webhook(f, { data: "menu" });
  await webhook(f, { text: "Отмена клиентом" });
  assert.equal((await workflow(f, receipt.id)).stage, "new");
});

test("accept button immediately confirms afternoon delivery, without text input or duplicate notifications", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  assert.equal(f.calls[0].body.reply_markup.inline_keyboard.flat().filter(b => b.callback_data.endsWith(":accepted")).length, 1);
  await webhook(f, { text: "/start " + new URL(receipt.tracking_url).searchParams.get("start"), chat: "20001" });
  const before = f.calls.length;
  const data = `s:${receipt.id}:0:accepted`;
  const responses = await Promise.all([webhook(f, { data }), webhook(f, { data })]);
  assert.equal(responses.every(r => r.status === 200), true);
  const w = await workflow(f, receipt.id);
  assert.equal(w.stage, "accepted");
  assert.equal(w.revision, 1);
  assert.equal(w.agreed_time, "Доставка во второй половине дня. Точное время согласуем с вами");
  assert.equal((await f.database.prepare("SELECT pending_action FROM bot_sessions WHERE chat_id = '12345'").first()).pending_action, null);
  const calls = f.calls.slice(before);
  assert.equal(calls.some(c => /Согласуйте время|введите.*время|18:00/.test(c.body.text ?? "")), false);
  assert.equal(calls.filter(c => c.body.chat_id === "20001" && c.body.text?.includes("Заказ подтверждён")).length, 1);
  assert.equal(calls.some(c => c.body.chat_id === "20001" && /Доставка: .*5 декабря/.test(c.body.text ?? "")), true);
  assert.equal(calls.some(c => /Дата:.*во второй половине дня|Доставка:.*во второй половине дня/.test(c.body.text ?? "")), false);
  assert.equal(calls.some(c => c.body.reply_markup?.inline_keyboard.flat().some(b => b.text === "Начать готовить")), true);
});

test("legacy delivery-time prompt cannot cancel or accept an order after upgrade", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  await webhook(f, { text: "/orders" });
  await f.database.prepare("UPDATE bot_sessions SET pending_action = 'accept',pending_order = ?,pending_revision = 0,expires_at = ? WHERE chat_id = '12345'")
    .bind(receipt.id, Date.parse("2026-12-02T10:15:00Z")).run();
  await webhook(f, { text: "18:00–19:00" });
  assert.equal((await workflow(f, receipt.id)).stage, "new");
  assert.equal((await f.database.prepare("SELECT pending_action FROM bot_sessions WHERE chat_id = '12345'").first()).pending_action, null);
  await action(f, receipt.id, "accepted");
  assert.equal((await workflow(f, receipt.id)).stage, "accepted");
});

test("legacy sent orders appear in menu and long lists have paging", async t => {
  const f = fixture(t);
  const receipt = await (await f.send()).json();
  const saved = await f.database.prepare("SELECT * FROM orders WHERE id = ?").bind(receipt.id).first();
  for (let i = 0; i < 10; i++) {
    await f.database.prepare("INSERT INTO orders(id,request_key,payload_hash,payload_json,status,created_at) VALUES(?,?,?,?,'sent',?)")
      .bind(crypto.randomUUID(), crypto.randomUUID(), saved.payload_hash, saved.payload_json, saved.created_at + i).run();
  }
  await webhook(f, { text: "/orders" });
  assert.equal((await f.database.prepare("SELECT COUNT(*) AS n FROM order_workflow").first()).n, 11);
  await webhook(f, { data: "list:new:0" });
  let buttons = f.calls.at(-1).body.reply_markup.inline_keyboard.flat();
  assert.equal(buttons.filter(b => b.callback_data.startsWith("o:")).length, 8);
  assert.equal(buttons.some(b => b.callback_data === "list:new:1"), true);
  await webhook(f, { data: "list:new:1" });
  buttons = f.calls.at(-1).body.reply_markup.inline_keyboard.flat();
  assert.equal(buttons.filter(b => b.callback_data.startsWith("o:")).length, 3);
  assert.equal(buttons.some(b => b.callback_data === "list:new:0"), true);
});

test("expired Telegram callback acknowledgement does not strand a retried update", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  f.worker = createWorker({ now: () => new Date("2026-12-02T10:00:00Z"), telegramFetch: async url =>
    url.endsWith("/answerCallbackQuery") ? Response.json({ ok: false, error_code: 400 }, { status: 400 }) : Response.json({ ok: true, result: { message_id: 42 } }),
  });
  await action(f, receipt.id, "accepted");
  assert.equal((await workflow(f, receipt.id)).stage, "accepted");
});

test("native hamburger menu registers commands only for the kitchen private chat", async () => {
  const calls = [];
  await configureKitchenMenu({ TELEGRAM_BOT_TOKEN: "123:test", TELEGRAM_CHAT_ID: "12345" }, async (url, init) => {
    calls.push({ method: url.split("/").at(-1), body: JSON.parse(init.body) });
    return Response.json({ ok: true, result: true });
  });
  assert.deepEqual(calls, [
    { method: "setMyCommands", body: { scope: { type: "chat", chat_id: "12345" }, commands: [
      { command: "orders", description: "Все заказы по статусам" }, { command: "today", description: "Заказы на сегодня" },
    ] } },
    { method: "setChatMenuButton", body: { chat_id: "12345", menu_button: { type: "commands" } } },
  ]);
  await assert.rejects(() => configureKitchenMenu({ TELEGRAM_BOT_TOKEN: "123:test", TELEGRAM_CHAT_ID: "@customer" }), /личный чат/);
  assert.equal(calls.length, 2);
});

test("hamburger all-orders command counts and lists statuses across dates; date filters still work", async t => {
  const f = fixture(t);
  const first = await (await f.send()).json();
  const input = order(); input.delivery_date = "2026-12-06";
  const second = await (await f.send(input)).json();
  for (const id of [first.id, second.id]) { await action(f, id, "accepted"); }
  await webhook(f, { text: "/orders" });
  assert.match(f.calls.at(-1).body.text, /Все заказы · все даты/);
  const accepted = f.calls.at(-1).body.reply_markup.inline_keyboard.flat().find(b => b.callback_data === "list:accepted:0");
  assert.match(accepted.text, /Принятые · 2/);
  await webhook(f, { data: "list:accepted:0" });
  let buttons = f.calls.at(-1).body.reply_markup.inline_keyboard.flat();
  assert.deepEqual(buttons.filter(b => b.callback_data.startsWith("o:")).map(b => b.callback_data), [`o:${first.id}`, `o:${second.id}`]);
  await webhook(f, { data: `o:${first.id}` });
  assert.equal(f.calls.at(-1).body.reply_markup.inline_keyboard.flat().some(b => b.text === "☰ Заказы" && b.callback_data === "all"), true);
  await webhook(f, { data: "menu" });
  assert.match(f.calls.at(-1).body.text, /Все заказы · все даты/);
  await webhook(f, { data: "date:2026-12-05" });
  await webhook(f, { data: "list:accepted:0" });
  buttons = f.calls.at(-1).body.reply_markup.inline_keyboard.flat();
  assert.deepEqual(buttons.filter(b => b.callback_data.startsWith("o:")).map(b => b.callback_data), [`o:${first.id}`]);
  await webhook(f, { data: "all" });
  assert.match(f.calls.at(-1).body.text, /Все заказы · все даты/);
  await webhook(f, { text: "/today" });
  await webhook(f, { data: "list:accepted:0" });
  assert.match(f.calls.at(-1).body.text, /Заказов нет/);
});

test("customers cannot register the kitchen menu; menu setup outage does not block the order list", async t => {
  const f = fixture(t);
  await f.send();
  await webhook(f, { text: "/orders", chat: "20001" });
  assert.equal(f.calls.some(c => /setMyCommands|setChatMenuButton/.test(c.url)), false);
  assert.equal(f.calls.at(-1).body.text.includes("Все заказы"), false);
  let last;
  f.worker = createWorker({ now: () => new Date("2026-12-02T10:00:00Z"), telegramFetch: async (url, init) => {
    if (url.endsWith("/setMyCommands")) return Response.json({ ok: false, error_code: 503 }, { status: 503 });
    last = JSON.parse(init.body);
    return Response.json({ ok: true, result: { message_id: 42 } });
  } });
  assert.equal((await webhook(f, { text: "/orders" })).status, 200);
  assert.match(last.text, /Все заказы · все даты/);
});

test("new and accepted Telegram cards keep the requested block order and human delivery date", async t => {
  const f = fixture(t); const receipt = await (await f.send()).json();
  const initial = f.calls[0].body.text;
  const sections = initial.split("\n\n");
  assert.equal(sections.length, 6);
  assert.match(sections[0], new RegExp(`^ТЕСТОВЫЙ ЗАКАЗ\\n№ ${orderNumber(receipt.id)}\\n🆕 Новый\\nДата: 5 декабря\\nГород: Ларнака\\nИтого: .+$`));
  assert.doesNotMatch(initial, /Состав заказа/);
  assert.match(sections[1], /Пожелания к блюду: Без лука/);
  assert.match(sections[2], /^Стоимость блюд: .+\nСтоимость доставки: .+/);
  assert.doesNotMatch(initial, /Количество по меню/);
  const boldLines = body => body.entities.map(e => {
    assert.equal(e.type, "bold");
    return body.text.slice(e.offset, e.offset + e.length);
  });
  assert.deepEqual(boldLines(f.calls[0].body), sections[0].split("\n").slice(3, 6));
  assert.equal(f.calls[0].body.parse_mode, undefined);
  assert.equal(sections[2].endsWith("Пожелания: Спасибо!"), true);
  assert.equal(sections[3], "Имя клиента: Анна\nКонтакт: @guest_customer\nАдрес: Ларнака, Main 5\nКурьеру: Вход со двора");
  assert.equal(sections[4], "Уведомления клиенту: не подключены");
  assert.equal(sections[5], "Способ оплаты: наличные\n⏳ Оплата не подтверждена");
  await action(f, receipt.id, "accepted");
  const edited = f.calls.filter(c=>c.url.endsWith("/editMessageText")).at(-1).body.text;
  assert.equal(edited, initial.replace("🆕 Новый", "✅ Принят"));
  assert.deepEqual(boldLines(f.calls.filter(c=>c.url.endsWith("/editMessageText")).at(-1).body), sections[0].split("\n").slice(3, 6));
});

test("Telegram measures preserve mixed ranges, portions and per-dish wishes without inventing unknown weight", () => {
  const base = { product_id: "p", variant_id: "v", variant_name: "Порция", price_minor: 800, quantity: 1, notes: "" };
  const text = kitchenOrderText({
    customer: { name: "Ильнар", contact: { type: "phone", value: "97961909" } },
    delivery_date: "2026-12-09", city: "Ларнака", address: "Ларнака, Ливадия, 13", payment: "revolut", delivery_time_note: "", courier_instructions: "",
    wishes: "Шоб всё было хорошо", currency: "EUR", subtotal_minor: 6400, delivery_fee_minor: 400, total_minor: 6800,
    items: [
      { ...base, product_name: "Суп", quantity: 2, portion: { min: 500, max: 500, unit: "ml" }, notes: "С шпинатом" },
      { ...base, product_name: "Салат", quantity: 2, portion: { min: 200, max: 250, unit: "g" } },
      { ...base, product_name: "Пирожки", quantity: 2, portion: { min: 1, max: 1, unit: "piece" } },
      { ...base, product_name: "Горячее", portion: { min: 1, max: 1, unit: "serving" } },
      { ...base, product_name: "Десерт", portion: null },
    ],
  }, "de3507fc-0000-0000-0000-000000000000");
  assert.match(text, /Дата: 9 декабря/);
  assert.match(text, /Объём: 1 л\nВес: 400–500 г\nШтучные блюда: 2 шт\./);
  assert.doesNotMatch(text, /Количество по меню/);
  assert.match(text, /Вес\/объём указаны не для всех блюд\./);
  assert.match(text, /Пожелания к блюду: С шпинатом/);
  assert.doesNotMatch(text, /^Вес: 0 г$/m);
  assert.equal(text.endsWith("Способ оплаты: Revolut\n⏳ Оплата не подтверждена"), true);
});

test("oversized formatted Telegram order is rejected before storing or sending", async t => {
  const f = fixture(t); const input = order();
  input.items = Array.from({length:20},()=>({...input.items[0],quantity:1,notes:"а".repeat(300)}));
  input.total_minor = variant.price_minor * 20 + 400;
  const response = await f.send(input);
  assert.equal(response.status,400);
  assert.equal((await response.json()).error,"message_too_long");
  assert.equal(f.calls.length,0);
  assert.equal((await f.database.prepare("SELECT COUNT(*) AS n FROM orders").first()).n,0);
});

test("display order numbers retain six digits and stay stable for the same ID", () => {
  assert.equal(orderNumber("00000000-0000-0000-0000-000000000001"), "000001");
  assert.equal(orderNumber("00000000-0000-0000-0000-0000000f423f"), "999999");
  assert.equal(orderNumber("00000000-0000-0000-0000-0000000f4240"), "000000");
  const id = "36a16711-5482-465c-9a05-38d32bd2ae57";
  assert.match(orderNumber(id), /^\d{6}$/);
  assert.equal(orderNumber(id.toUpperCase()), orderNumber(id));
});

test("mobile app orders are off by default and never weaken the website checks", async t => {
  const f = fixture(t);
  const app = { Origin: undefined, "X-FD-Client": "mobile-app" };
  const appSend = (input = order(), headers = {}) => f.worker.fetch(new Request("https://food.example/api/orders", {
    method: "POST",
    headers: Object.fromEntries(Object.entries({ "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), "CF-Connecting-IP": "192.0.2.9", ...app, ...headers }).filter(([, v]) => v !== undefined)),
    body: JSON.stringify(input),
  }), f.env);
  const disabled = await appSend();
  assert.equal(disabled.status, 403);
  assert.equal((await disabled.json()).error, "mobile_disabled");
  f.env.MOBILE_ORDERS_ENABLED = "true";
  // A web page cannot claim to be the app: browsers always attach Origin to a cross-origin POST.
  assert.equal((await appSend(order(), { Origin: "https://evil.example" })).status, 403);
  assert.equal((await appSend(order(), { Origin: "https://food.example" })).status, 403);
  // The website path still requires its own Origin and Turnstile.
  assert.equal((await f.send(order(), undefined, { Origin: "https://foreign.example" })).status, 403);
  assert.equal(f.calls.length, 0);
  const { turnstile_token, ...withoutToken } = order();
  const sent = await appSend(withoutToken);
  assert.equal(sent.status, 201);
  assert.equal((await sent.json()).status, "sent");
  assert.equal(f.calls.length, 1);
  assert.equal(f.verifications.length, 0);
});

test("mobile app orders have a tighter per-connection allowance", async t => {
  const f = fixture(t);
  f.env.MOBILE_ORDERS_ENABLED = "true";
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    const input = { ...order(), customer: { name: "", contact: { type: "telegram", value: `guest_customer_${i}` } }, items: [{ ...order().items[0], quantity: i + 1 }], total_minor: variant.price_minor * (i + 1) + 400 };
    const response = await f.worker.fetch(new Request("https://food.example/api/orders", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), "CF-Connecting-IP": "192.0.2.10", "X-FD-Client": "mobile-app" },
      body: JSON.stringify(input),
    }), f.env);
    statuses.push(response.status);
  }
  assert.deepEqual(statuses, [201, 201, 201, 201, 429, 429]);
});
