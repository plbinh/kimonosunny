/**
 * Test helper: an in-memory SQLite database (Node's built-in node:sqlite) with the D1 calls the
 * booking store uses, and the real migrations from /migrations applied. Not used by the app.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import type { SqlDatabase, SqlStatement } from "./sql-store";

const MIGRATIONS = join(process.cwd(), "migrations");

export function createTestDatabase(): SqlDatabase {
  const db = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }

  const statement = (query: string, values: SQLInputValue[] = []): SqlStatement => ({
    bind: (...next: unknown[]) => statement(query, next.map((v) => (v === undefined ? null : (v as SQLInputValue)))),
    first: async <T>() => (db.prepare(query).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: db.prepare(query).all(...values) as T[] }),
    run: async () => ({ meta: { changes: Number(db.prepare(query).run(...values).changes) } }),
  });

  return { prepare: (query) => statement(query) };
}
