import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import type { Plugin } from "vite";
import { createWorker, type Env } from "./worker.ts";
import { localDatabase } from "./local-database.ts";

export function localOrders(): Plugin {
  const worker = createWorker({ allowLocalTestKeys: true });
  return {
    name: "local-test-orders",
    apply: "serve",
    configureServer(server) {
      mkdirSync(resolve(server.config.root, ".local"), { recursive: true });
      const { database, close } = localDatabase(resolve(server.config.root, ".local/orders.sqlite"));
      server.httpServer?.once("close", close);
      server.middlewares.use(async (incoming, outgoing, next) => {
        if (!incoming.url?.startsWith("/api/")) return next();
        try {
          const headers = new Headers();
          for (const [key, value] of Object.entries(incoming.headers)) {
            if (value) headers.set(key, Array.isArray(value) ? value.join(", ") : value);
          }
          // Local clients cannot spoof the rate-limit address used by the Worker.
          headers.set("CF-Connecting-IP", incoming.socket.remoteAddress ?? "local");
          const base = `http://${incoming.headers.host ?? "127.0.0.1:8080"}`;
          let bytes = 0;
          const chunks: Buffer[] = [];
          for await (const chunk of incoming) {
            bytes += chunk.length;
            if (bytes > 32_768) { outgoing.writeHead(413, { "Content-Type": "application/json" }); outgoing.end(JSON.stringify({ message: "Слишком много данных в заказе." })); return; }
            chunks.push(chunk);
          }
          let secrets: Record<string, string | undefined> = {};
          try { secrets = parseEnv(readFileSync(resolve(server.config.root, ".dev.vars"), "utf8")); }
          catch { /* Missing configuration stays disabled. */ }
          const env: Env = {
            ...secrets, ORDERS_DB: database,
            TURNSTILE_SITE_KEY: secrets.TURNSTILE_SITE_KEY || "1x00000000000000000000AA",
            TURNSTILE_SECRET_KEY: secrets.TURNSTILE_SECRET_KEY || "1x0000000000000000000000000000000AA",
            ASSETS: { async fetch(request) {
              if (new URL(request instanceof Request ? request.url : request).pathname !== "/output/menu_delivery/menu.json") return new Response(null, { status: 404 });
              return new Response(readFileSync(resolve(server.config.root, "output/menu_delivery/menu.json")), { headers: { "Content-Type": "application/json" } });
            } },
          };
          const method = incoming.method ?? "GET";
          const response = await worker.fetch(new Request(new URL(incoming.url, base), {
            method, headers,
            ...(!["GET", "HEAD"].includes(method) ? { body: Buffer.concat(chunks) } : {}),
          }), env);
          outgoing.writeHead(response.status, Object.fromEntries(response.headers));
          outgoing.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          outgoing.writeHead(503, { "Content-Type": "application/json" });
          outgoing.end(JSON.stringify({ message: "Локальная отправка недоступна. Проверьте настройки." }));
        }
      });
    },
  };
}
