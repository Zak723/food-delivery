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
    assert.equal((await f.send(input, undefined, { "CF-Connecting-IP": crypto.randomUUID() })).status, 400);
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
