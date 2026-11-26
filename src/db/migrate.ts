import { config } from "../config";
import { sqlite } from "./client";
import { migrations } from "./migrations";

/**
 * Applies every pending migration exactly once. Each migration runs inside its
 * own transaction together with the bookkeeping row, so a failure never leaves
 * the schema half-applied.
 */
export function runMigrations(): void {
  sqlite.run(
    "CREATE TABLE IF NOT EXISTS `_migrations` (`name` text PRIMARY KEY NOT NULL, `applied_at` integer NOT NULL DEFAULT (unixepoch()))",
  );

  const applied = new Set(
    sqlite
      .query<{ name: string }, []>("SELECT name FROM _migrations")
      .all()
      .map((row) => row.name),
  );

  const apply = sqlite.transaction((migration: (typeof migrations)[number]) => {
    sqlite.exec(migration.sql);
    sqlite.query("INSERT INTO _migrations (name) VALUES (?)").run(migration.name);
  });

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;
    apply(migration);
    console.log(`[db] applied migration ${migration.name}`);
  }
}

if (import.meta.main) {
  runMigrations();
  console.log(`[db] migrations up to date (${config.databasePath})`);
}
