import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { localOrders } from "./server/local-plugin.ts";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    localOrders(),
    {
      name: "canonical-menu-assets",
      apply: "build",
      closeBundle() {
        // Copies for deployment only; the editable data and SVGs remain in output/.
        const target = path.join(root, "dist/output/menu_delivery");
        mkdirSync(target, { recursive: true });
        cpSync(path.join(root, "output/menu_delivery"), target, {
          recursive: true,
        });
      },
    },
  ],
  resolve: { alias: { "@": path.join(root, "assets") } },
  publicDir: false,
  server: {
    fs: {
      deny: [".env", ".env.*", ".dev.vars", ".dev.vars.*", "*.{crt,pem}", "**/.git/**", "**/.local/**", "**/.wrangler/**"],
    },
  },
  build: { outDir: "dist" },
});
