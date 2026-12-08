import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import type { Database } from "./worker.ts";

/** Local SQLite implements the small D1 surface used by the same Worker handler. */
export function localDatabase(filename: string) {
  const sqlite = new DatabaseSync(filename);
  sqlite.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
  const database: Database = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      let params: (string | number | null)[] = [];
      return {
        bind(...values) { params = values; return this; },
        async first<T>() { return (statement.get(...params) as T | undefined) ?? null; },
        async all<T>() { return { results: statement.all(...params) as T[] }; },
        async run() { return { meta: { changes: Number(statement.run(...params).changes) } }; },
      };
    },
  };
  return { database, close: () => sqlite.close() };
}
