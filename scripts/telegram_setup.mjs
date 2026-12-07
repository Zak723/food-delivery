import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const file = new URL("../.dev.vars", import.meta.url);
const expectedBot = "TestZakharFoodBot";
const expectedRecipient = "zakharlobanov";
try {
  const content = readFileSync(file, "utf8");
  const { TELEGRAM_BOT_TOKEN: token } = parseEnv(content);
  if (!token || !/^\d+:[\w-]+$/.test(token))
    throw new Error("Вставьте токен от BotFather в TELEGRAM_BOT_TOKEN в локальном файле .dev.vars.");
  async function telegram(method) {
    let response, body;
    try {
      response = await fetch(`https://api.telegram.org/bot${token}/${method}`, { signal: AbortSignal.timeout(15_000) });
      body = await response.json();
    } catch { throw new Error("Не удалось связаться с Telegram. Проверьте соединение и повторите попытку."); }
    if (!response.ok || !body.ok) throw new Error(method === "getUpdates"
      ? "Не удалось прочитать сообщения бота. Если у него уже настроен webhook, сначала нужно проверить существующее подключение."
      : "Telegram не принял токен. Проверьте его в BotFather.");
    return body.result;
  }
  const bot = await telegram("getMe");
  if (bot.username?.toLowerCase() !== expectedBot.toLowerCase())
    throw new Error(`Это токен другого бота. Нужен @${expectedBot}.`);
  const updates = await telegram("getUpdates");
  const recipient = updates.map(update => update.message).filter(message =>
    message?.chat?.type === "private" && !message.from?.is_bot &&
    message.from?.username?.toLowerCase() === expectedRecipient &&
    message.chat.id === message.from.id,
  ).at(-1);
  if (!recipient) throw new Error(`Отправьте /start боту @${expectedBot} из аккаунта @${expectedRecipient}, затем повторите настройку.`);
  const change = (source, key, value) => new RegExp(`^${key}=.*$`, "m").test(source)
    ? source.replace(new RegExp(`^${key}=.*$`, "m"), `${key}="${value}"`)
    : source + `\n${key}="${value}"\n`;
  const withChat = change(content, "TELEGRAM_CHAT_ID", String(recipient.chat.id));
  writeFileSync(file, change(withChat, "TELEGRAM_ENABLED", "true"), { mode: 0o600 });
  console.log(`Подключён @${expectedBot}, получатель @${expectedRecipient}. Сообщения не отправлялись.`);
  console.log("Теперь можно оформить тестовый заказ на локальном сайте. Токен не выводится и не добавляется в Git.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Не удалось настроить Telegram.");
  process.exitCode = 1;
}
