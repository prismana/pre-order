import { db } from "../db/client";
import { settings } from "../db/schema";
import { itemsSchema, normalizePhone, type BatchItem } from "./validation";

export type { BatchItem };

export const DEFAULT_ITEMS: BatchItem[] = [
  { id: "kaos-premium", name: "Kaos Premium Combed 30s", price: 125_000 },
  { id: "hoodie-oversize", name: "Hoodie Oversize Fleece", price: 275_000 },
  { id: "totebag-kanvas", name: "Totebag Kanvas 12oz", price: 85_000 },
  { id: "jaket-bomber", name: "Jaket Bomber Premium", price: 335_000 },
];

function isoDateAfterDays(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export interface StoreSettings {
  storeName: string;
  batchName: string;
  batchDescription: string;
  targetDate: string;
  quota: number;
  ordersOpen: boolean;
  items: BatchItem[];
  whatsappNumber: string;
}

/** Default values used when a settings row is missing (e.g. right after install). */
export function defaultSettings(): Record<string, string> {
  return {
    store_name: "Open Pre-Order",
    batch_name: "Batch Pre-Order #1",
    batch_description:
      "Pre-order terbatas untuk koleksi terbaru. Amankan slot kamu sebelum kuota batch habis.",
    batch_target_date: isoDateAfterDays(30),
    batch_quota: "100",
    orders_open: "true",
    items: JSON.stringify(DEFAULT_ITEMS),
    whatsapp_number: "",
  };
}

let cachedDefaults: Record<string, string> | null = null;

function resolvedDefaults(): Record<string, string> {
  cachedDefaults ??= defaultSettings();
  return cachedDefaults;
}

function parseItems(raw: string | undefined): BatchItem[] {
  if (!raw) return DEFAULT_ITEMS;
  try {
    const parsed = itemsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_ITEMS;
  } catch {
    return DEFAULT_ITEMS;
  }
}

export function getSettings(): StoreSettings {
  const rows = db.select().from(settings).all();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const defaults = resolvedDefaults();
  const read = (key: string): string => (map.get(key) ?? defaults[key] ?? "").trim();

  const parsedQuota = Number.parseInt(read("batch_quota"), 10);
  const quota = Number.isInteger(parsedQuota) && parsedQuota > 0 ? parsedQuota : 100;
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(read("batch_target_date"))
    ? read("batch_target_date")
    : isoDateAfterDays(30);

  return {
    storeName: read("store_name") || "Open Pre-Order",
    batchName: read("batch_name") || "Batch Pre-Order #1",
    batchDescription: read("batch_description") || defaults.batch_description || "",
    targetDate,
    quota,
    ordersOpen: read("orders_open") === "true",
    items: parseItems(map.get("items")),
    whatsappNumber: read("whatsapp_number"),
  };
}

/** Inserts any missing settings rows without touching existing values. */
export function ensureDefaultSettings(): void {
  const defaults = resolvedDefaults();
  db.insert(settings)
    .values(Object.entries(defaults).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing()
    .run();
}

/** Upserts a batch of settings and returns the freshly parsed config. */
export function updateSettings(values: Record<string, string>): StoreSettings {
  const updatedAt = new Date();
  db.transaction((tx) => {
    for (const [key, value] of Object.entries(values)) {
      tx.insert(settings)
        .values({ key, value, updatedAt })
        .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } })
        .run();
    }
  });
  return getSettings();
}

/** Convenience helper for the "WhatsApp number" setting. */
export function resolveStoreWhatsapp(value: string): string {
  return normalizePhone(value);
}
