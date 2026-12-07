import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createWorker } from "../server/worker.ts";
import { localDatabase } from "../server/local-database.ts";

const menu = JSON.parse(readFileSync(new URL("../output/menu_delivery/menu.json", import.meta.url), "utf8"));
const product = menu.products[0], variant = product.variants[0];
function order() {
  return {
    customer: { name: " Анна ", contact: { type: "telegram", value: "guest_customer" } },
    items: [{ variant_id: variant.id, quantity: 2, price_minor: 1, product_name: "Подмена названия", notes: " Без лука " }],
    address: "Ларнака, Main 5", delivery_date: "2026-12-05", payment: "cash",
    courier_instructions: "Вход со двора", wishes: "Спасибо!", total_minor: variant.price_minor * 2 + 400,
    chat_id: "НЕ ДОЛЖНО ИСПОЛЬЗОВАТЬСЯ",
  };
}
function fixture(t, telegramFetch) {
  const { database, close } = localDatabase(":memory:");
  t.after(close);
  const calls = [];
  const worker = createWorker({
    now: () => new Date("2026-12-02T10:00:00Z"),
    telegramFetch: async (url, init) => {
      calls.push({ url, body: JSON.parse(init.body) });
      return telegramFetch ? telegramFetch(calls.length) : Response.json({ ok: true, result: { message_id: 42 } });
    },
  });
  const env = {
    TELEGRAM_ENABLED: "true", TELEGRAM_BOT_TOKEN: "123:test-token", TELEGRAM_CHAT_ID: "12345",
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
  return { send, env, calls, worker, database };
}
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
    input => input.customer.name = " ",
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
    assert.equal((await f.send(input)).status, 400);
  }
  const input = order(); input.total_minor = 1;
  const response = await f.send(input);
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error, "price_changed");
  assert.equal(f.calls.length, 0);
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
  for (let i = 0; i < 9; i++) assert.equal((await f.send()).status, 201);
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
