import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { randomBytes } from "node:crypto";
import { configureKitchenMenu } from "../server/telegram-workflow.ts";

try {
  const file = new URL("../.dev.vars", import.meta.url);
  const content = readFileSync(file, "utf8");
  const vars = parseEnv(content);
  if (process.argv[2] === "--prepare") {
    if (!vars.TELEGRAM_WEBHOOK_SECRET) {
      const line = `TELEGRAM_WEBHOOK_SECRET="${randomBytes(32).toString("hex")}"`;
      writeFileSync(file, /^TELEGRAM_WEBHOOK_SECRET=.*$/m.test(content) ? content.replace(/^TELEGRAM_WEBHOOK_SECRET=.*$/m, line) : content + "\n" + line + "\n", { mode: 0o600 });
    }
    console.log("Секрет webhook сохранён в .dev.vars. Сеть и настройки Telegram не изменялись.");
  } else {
    const url = new URL(process.argv[2]);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw new Error("Укажите HTTPS-адрес сайта без пути, например https://food.zakharlobanov.com.");
    const token = vars.TELEGRAM_BOT_TOKEN, secret = vars.TELEGRAM_WEBHOOK_SECRET;
    if (!token || !secret || !/^[A-Za-z0-9_-]{32,256}$/.test(secret)) throw new Error("Проверьте токен и TELEGRAM_WEBHOOK_SECRET в .dev.vars. Для создания секрета: npm run telegram:webhook -- --prepare.");
    if (!/^[1-9]\d+$/.test(vars.TELEGRAM_CHAT_ID ?? "")) throw new Error("Сначала настройте личный TELEGRAM_CHAT_ID кухни.");
    const api = async (method, body) => {
      const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error("Telegram не подтвердил настройку. Проверьте токен и подключение.");
      return result.result;
    };
    const bot = await api("getMe", {});
    if (bot.username?.toLowerCase() !== "testzakharfoodbot") throw new Error("Нужен токен @TestZakharFoodBot.");
    const webhook = new URL("/api/telegram/webhook", url).href;
    const previous = await api("getWebhookInfo", {});
    if (previous.url && previous.url !== webhook) throw new Error("У бота подключён другой webhook. Он не изменён; сначала проверьте текущее подключение.");
    const probe = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret }, body: "{}", signal: AbortSignal.timeout(15_000) });
    if (!probe.ok || (await probe.text()) !== "ok") throw new Error("Обработчик сайта ещё не готов или секрет не совпадает. Сначала опубликуйте код, примените схему D1 и установите секрет в Worker.");
    await api("setWebhook", { url: webhook, secret_token: secret, allowed_updates: ["message", "callback_query"] });
    const check = await api("getWebhookInfo", {});
    if (check.url !== webhook) throw new Error("Не удалось подтвердить адрес webhook.");
    await configureKitchenMenu(vars);
    console.log("Webhook @TestZakharFoodBot подключён и проверен. Меню кухни: /orders.");
  }
} catch (error) {
  // Never print upstream URLs containing tokens or raw exceptions from fetch.
  console.error(error instanceof Error && !["TypeError", "TimeoutError"].includes(error.name) ? error.message : "Проверьте адрес сайта, настройки и подключение.");
  process.exitCode = 1;
}
