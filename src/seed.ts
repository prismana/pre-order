import { count, eq } from "drizzle-orm";
import { config } from "./config";
import { db } from "./db/client";
import { runMigrations } from "./db/migrate";
import { orders, users } from "./db/schema";
import { ensureDefaultSettings, getSettings } from "./lib/settings";

type Seed = [code: string, name: string, phone: string, item: number, qty: number, status: string, daysAgo: number, notes?: string];

const SAMPLES: Seed[] = [
  ["PO-1001", "Sarah Wijaya", "6281234567890", 0, 2, "pending", 0, "Ukuran L, warna hitam"],
  ["PO-1002", "Budi Santoso", "6281299887766", 1, 1, "confirmed", 1],
  ["PO-1003", "Rina Kartika", "6281311223344", 2, 3, "in_production", 2, "Bordir nama: RINA"],
  ["PO-1004", "Andi Pratama", "6285212345678", 3, 1, "completed", 4],
  ["PO-1005", "Maya Sari", "6287890123456", 0, 2, "pending", 3],
  ["PO-1006", "Dimas Nugroho", "6281122334455", 1, 2, "cancelled", 5, "Batal karena ganti ukuran"],
  ["PO-1007", "Citra Lestari", "6289567890123", 2, 4, "confirmed", 2],
  ["PO-1008", "Fajar Ramadhan", "6281344556677", 3, 1, "in_production", 6, "Kirim ke kantor"],
  ["PO-1009", "Nadia Putri", "6281777888999", 0, 1, "completed", 8],
  ["PO-1010", "Yoga Saputra", "6282233445566", 1, 3, "pending", 1, "Warna navy"],
];

export async function seed(): Promise<void> {
  runMigrations();
  ensureDefaultSettings();

  const existingUser = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, config.adminUsername))
    .get();

  if (existingUser) {
    console.log(`[seed] admin user "${config.adminUsername}" already exists — skipping`);
  } else {
    const passwordHash = await Bun.password.hash(config.adminPassword);
    db.insert(users)
      .values({ username: config.adminUsername, passwordHash, createdAt: new Date() })
      .run();
    console.log(`[seed] created admin user "${config.adminUsername}"`);
    if (config.adminPassword === "admin12345") {
      console.warn("[seed] WARNING: default admin password in use. Change ADMIN_PASSWORD before production.");
    }
  }

  const settings = getSettings();
  const existingOrders = Number(db.select({ value: count() }).from(orders).get()?.value ?? 0);
  if (existingOrders > 0) {
    console.log(`[seed] ${existingOrders} order(s) present — skipping sample data`);
    return;
  }

  db.transaction((tx) => {
    for (const [code, name, phone, itemIndex, qty, status, daysAgo, notes] of SAMPLES) {
      const item = settings.items[itemIndex % settings.items.length];
      if (!item) continue;
      const createdAt = new Date(Date.now() - daysAgo * 86_400_000);
      tx.insert(orders)
        .values({
          orderCode: code,
          customerName: name,
          phoneNumber: phone,
          itemId: item.id,
          itemName: item.name,
          unitPrice: item.price,
          quantity: qty,
          totalPrice: item.price * qty,
          notes: notes ?? null,
          status: status as "pending",
          createdAt,
          updatedAt: createdAt,
        })
        .run();
    }
  });

  console.log(`[seed] inserted ${SAMPLES.length} sample orders`);
}

if (import.meta.main) {
  await seed();
  console.log("[seed] done");
}
