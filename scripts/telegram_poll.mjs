import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { localDatabase } from "../server/local-database.ts";
import { createWorker } from "../server/worker.ts";
import { configureKitchenMenu } from "../server/telegram-workflow.ts";

// Local bot runner. Never deletes/replaces a configured production webhook.
let close;
try {
  const secrets = parseEnv(readFileSync(new URL("../.dev.vars", import.meta.url), "utf8"));
  if (!secrets.TELEGRAM_BOT_TOKEN || !secrets.TELEGRAM_CHAT_ID || secrets.TELEGRAM_ENABLED !== "true") throw new Error("Сначала выполните настройку: npm run telegram:setup.");
  const api = async (method, body) => {
    const response = await fetch(`https://api.telegram.org/bot${secrets.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(35_000),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error("Telegram временно недоступен. Проверьте подключение и настройки бота.");
    return result.result;
  };
  const bot = await api("getMe", {});
  if (bot.username?.toLowerCase() !== "testzakharfoodbot") throw new Error("Нужен токен @TestZakharFoodBot.");
  const info = await api("getWebhookInfo", {});
  if (info.url) throw new Error("У бота уже настроен webhook. Локальный polling не запущен, подключение не изменено.");
  await configureKitchenMenu(secrets);
  mkdirSync(new URL("../.local/", import.meta.url), { recursive: true });
  const local = localDatabase(fileURLToPath(new URL("../.local/orders.sqlite", import.meta.url)));
  close = local.close;
  const secret = crypto.randomUUID();
  const env = { ...secrets, ORDERS_DB: local.database, TELEGRAM_WEBHOOK_SECRET: secret, ASSETS: { fetch: async () => new Response(null, { status: 404 }) } };
  const worker = createWorker();
  let stopping = false;
  process.once("SIGINT", () => { stopping = true; });
  process.once("SIGTERM", () => { stopping = true; });
  let offset = 0;
  console.log("Локальная обработка @TestZakharFoodBot запущена. Меню кухни: /orders. Остановка: Ctrl+C.");
  while (!stopping) {
    try {
      const updates = await api("getUpdates", { offset, timeout: 20, allowed_updates: ["message", "callback_query"] });
      for (const update of updates) {
        const response = await worker.fetch(new Request("http://localhost/api/telegram/webhook", {
          method: "POST", headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret }, body: JSON.stringify(update),
        }), env);
        if (!response.ok) throw new Error("Обработка обновления отложена.");
        offset = update.update_id + 1;
      }
      await worker.scheduled(null, env);
    } catch { console.error("Временная ошибка. Повтор через 5 секунд; данные заказов сохранены."); await new Promise(resolve => setTimeout(resolve, 5000)); }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Не удалось запустить бота.");
  process.exitCode = 1;
} finally { close?.(); }
