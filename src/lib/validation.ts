import { z } from "zod";
import { ORDER_STATUSES } from "../db/schema";

const NAME_PATTERN = /^[\p{L}\p{M}\p{N}\s.'’\-]+$/u;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ITEM_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** Removes control characters that could be used to smuggle payloads. */
export function stripControl(value: string, keepNewlines = false): string {
  const pattern = keepNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
    : /[\u0000-\u001F\u007F]/g;
  return value.replace(pattern, "").trim();
}

/** Normalises Indonesian phone numbers into the `62...` format WhatsApp expects. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (/^0\d+$/.test(digits)) return `62${digits.slice(1)}`;
  return digits;
}

const customerName = z
  .string()
  .transform((value) => stripControl(value))
  .pipe(
    z
      .string()
      .min(2, "Nama minimal 2 karakter")
      .max(80, "Nama maksimal 80 karakter")
      .regex(NAME_PATTERN, "Nama mengandung karakter yang tidak diperbolehkan"),
  );

const phoneNumber = z
  .string()
  .transform((value) => stripControl(value))
  .pipe(
    z
      .string()
      .min(1, "Nomor WhatsApp wajib diisi")
      .max(24, "Nomor WhatsApp terlalu panjang")
      .regex(/^[+\d\s().-]+$/, "Nomor WhatsApp hanya boleh berisi angka"),
  )
  .transform((value) => normalizePhone(value))
  .pipe(
    z
      .string()
      .regex(/^62\d{8,14}$/, "Nomor WhatsApp tidak valid (contoh: 0812 3456 7890)"),
  );

export const optionalEmail = z
  .string()
  .transform((value) => stripControl(value))
  .pipe(
    z.union([
      z.literal(""),
      z.string().max(160, "Email maksimal 160 karakter").regex(EMAIL_PATTERN, "Format email tidak valid"),
    ]),
  )
  .transform((value) => (value === "" ? undefined : value));

export const optionalNotes = z
  .string()
  .transform((value) => stripControl(value, true))
  .pipe(z.string().max(500, "Catatan maksimal 500 karakter"))
  .transform((value) => (value === "" ? undefined : value));

export const orderPayloadSchema = z.object({
  customer_name: customerName,
  phone_number: phoneNumber,
  email: optionalEmail,
  item_id: z
    .string()
    .transform((value) => stripControl(value).toLowerCase())
    .pipe(z.string().regex(ITEM_ID_PATTERN, "Item tidak dikenal")),
  quantity: z
    .number()
    .int("Jumlah harus bilangan bulat")
    .min(1, "Minimal 1 pcs")
    .max(50, "Maksimal 50 pcs per pesanan"),
  notes: optionalNotes,
});

export type OrderPayload = z.infer<typeof orderPayloadSchema>;

export const orderStatusSchema = z.enum(ORDER_STATUSES);

export const loginSchema = z.object({
  username: z
    .string()
    .transform((value) => stripControl(value))
    .pipe(z.string().min(1, "Username wajib diisi").max(60, "Username terlalu panjang")),
  password: z.string().min(1, "Password wajib diisi").max(200, "Password terlalu panjang"),
});

export const itemsSchema = z
  .array(
    z.object({
      id: z
        .string()
        .transform((value) => value.trim())
        .pipe(z.string().regex(ITEM_ID_PATTERN, "ID item hanya boleh huruf/angka kecil, - dan _")),
      name: z
        .string()
        .transform((value) => stripControl(value))
        .pipe(z.string().min(1, "Nama item wajib diisi").max(80, "Nama item maksimal 80 karakter")),
      price: z
        .number()
        .int("Harga harus bilangan bulat (tanpa desimal)")
        .min(0, "Harga tidak boleh negatif")
        .max(1_000_000_000, "Harga terlalu besar"),
    }),
  )
  .min(1, "Minimal 1 item")
  .max(20, "Maksimal 20 item")
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length, {
    message: "ID item tidak boleh duplikat",
  });

export type BatchItem = z.infer<typeof itemsSchema>[number];

const isoDate = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat YYYY-MM-DD"))
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Tanggal tidak valid");

export const settingsPayloadSchema = z.object({
  store_name: z
    .string()
    .transform((value) => stripControl(value))
    .pipe(z.string().min(2, "Nama toko minimal 2 karakter").max(60, "Nama toko maksimal 60 karakter")),
  batch_name: z
    .string()
    .transform((value) => stripControl(value))
    .pipe(z.string().min(3, "Nama batch minimal 3 karakter").max(80, "Nama batch maksimal 80 karakter")),
  batch_description: z
    .string()
    .transform((value) => stripControl(value, true))
    .pipe(
      z
        .string()
        .min(10, "Deskripsi minimal 10 karakter")
        .max(300, "Deskripsi maksimal 300 karakter"),
    ),
  batch_target_date: isoDate,
  batch_quota: z
    .number()
    .int("Kuota harus bilangan bulat")
    .min(1, "Kuota minimal 1")
    .max(100_000, "Kuota maksimal 100.000"),
  whatsapp_number: z
    .string()
    .transform((value) => normalizePhone(value))
    .pipe(z.union([z.literal(""), z.string().regex(/^62\d{8,14}$/, "Nomor WhatsApp toko tidak valid")])),
  items: z.string().transform((value, ctx) => {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "Format JSON item tidak valid" });
      return z.NEVER;
    }

    const result = itemsSchema.safeParse(parsedJson);
    if (!result.success) {
      ctx.addIssue({
        code: "custom",
        message: result.error.issues[0]?.message ?? "Daftar item tidak valid",
      });
      return z.NEVER;
    }
    return result.data;
  }),
});

/** Maps a Zod error into a `{ field: message }` record for template rendering. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
