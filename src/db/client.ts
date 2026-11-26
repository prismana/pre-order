import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { config } from "../config";
import * as schema from "./schema";

function openDatabase(path: string): Database {
  if (path !== ":memory:" && !path.startsWith("file:")) {
    mkdirSync(dirname(path), { recursive: true });
  }

  const database = new Database(path, { create: true, strict: true });
  database.run("PRAGMA journal_mode = WAL;");
  database.run("PRAGMA foreign_keys = ON;");
  database.run("PRAGMA busy_timeout = 5000;");
  return database;
}

export const sqlite = openDatabase(config.databasePath);
export const db = drizzle(sqlite, { schema });

export type DB = typeof db;
