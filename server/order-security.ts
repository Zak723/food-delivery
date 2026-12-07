import type { Database, Env } from "./worker.ts";

export class OrderError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const isTestKey = (key: string) => /^[123]x0000000000/.test(key);
export function turnstileConfig(env: Env, url: URL, allowLocalTestKeys = false) {
  const siteKey = env.TURNSTILE_SITE_KEY?.trim() ?? "";
  const secret = env.TURNSTILE_SECRET_KEY?.trim() ?? "";
  const hosts = (env.TURNSTILE_HOSTNAMES ?? "").split(",").map(h => h.trim().toLowerCase()).filter(Boolean);
  const localTest = allowLocalTestKeys && localHosts.has(url.hostname) &&
    siteKey === "1x00000000000000000000AA" && secret === "1x0000000000000000000000000000000AA";
  if (!siteKey || !secret || (!localTest && (isTestKey(siteKey) || isTestKey(secret) || !hosts.includes(url.hostname))))
    throw new OrderError(503, "security_not_configured", "Проверка безопасности пока не настроена. Данные формы сохранены.");
  return { siteKey, secret, hosts, localTest };
}
export async function verifyTurnstile(token: unknown, config: ReturnType<typeof turnstileConfig>, request: Request, verify: typeof fetch) {
  if (typeof token !== "string" || !token || token.length > 2048)
    throw new OrderError(403, "verification_required", "Пройдите проверку безопасности и повторите оформление.");
  let result: any;
  try {
    const response = await verify("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: config.secret, response: token, remoteip: request.headers.get("CF-Connecting-IP") ?? undefined }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error("Unavailable");
    result = await response.json();
  } catch {
    throw new OrderError(503, "verification_unavailable", "Не удалось выполнить проверку безопасности. Данные сохранены, попробуйте ещё раз.");
  }
  if (result?.success !== true || (config.localTest
    ? result.hostname !== "example.com"
    : result.hostname !== new URL(request.url).hostname || result.action !== "checkout"))
    throw new OrderError(403, "verification_failed", "Проверка безопасности не пройдена или устарела. Повторите её и оформите заказ ещё раз.");
}
export async function hash(value: string) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, "0")).join("");
}
export function contactIdentity(contact: { type: string; value: string }) {
  return contact.type + ":" + (contact.type === "phone" ? contact.value.replace(/^\+/, "").replace(/^00/, "") : contact.value.toLowerCase());
}
// One atomic INSERT ... SELECT enforces a rolling window, including concurrent requests.
export async function limit(db: Database, scope: string, now: number, window: number, maximum: number, message: string) {
  const row = await db.prepare("INSERT INTO order_attempts (id, scope, created_at) SELECT ?, ?, ? WHERE (SELECT COUNT(*) FROM order_attempts WHERE scope = ? AND created_at > ?) < ? RETURNING id")
    .bind(crypto.randomUUID(), scope, now, scope, now - window, maximum).first<{ id: string }>();
  if (!row) throw new OrderError(429, "rate_limit", message);
  await db.prepare("DELETE FROM order_attempts WHERE created_at <= ?").bind(now - 900_000).run();
}
