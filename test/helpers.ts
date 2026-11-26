// Test bootstrap: force an isolated in-memory database before any app module
// is imported, so the suite never touches ./data/app.db.
process.env.NODE_ENV = "test";
process.env.DATABASE_PATH = ":memory:";
process.env.SESSION_SECRET = "test-session-secret-that-is-long-enough-1234567890";
process.env.PUBLIC_DIR = "./public";

const { app } = await import("../src/index");
const { db } = await import("../src/db/client");
const { runMigrations } = await import("../src/db/migrate");
const { ensureDefaultSettings, updateSettings } = await import("../src/lib/settings");
const { orders, sessions, settings, users } = await import("../src/db/schema");

runMigrations();
ensureDefaultSettings();

export const BASE = "http://localhost:3000";
export const ADMIN_USERNAME = "admin";
export const ADMIN_PASSWORD = "test-password-123";

export { app, db, orders, sessions, settings, updateSettings, users };

let adminReady = false;

export async function ensureAdmin(): Promise<void> {
  if (adminReady) return;
  const passwordHash = await Bun.password.hash(ADMIN_PASSWORD);
  db.insert(users)
    .values({ username: ADMIN_USERNAME, passwordHash, createdAt: new Date() })
    .onConflictDoNothing()
    .run();
  adminReady = true;
}

/** Clears mutable data between tests while keeping the admin user. */
export function resetData(): void {
  db.delete(sessions).run();
  db.delete(orders).run();
  db.delete(settings).run();
  ensureDefaultSettings();
}

export function cookieFrom(response: Response, name: string): string | undefined {
  const raw =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie") ?? ""];

  for (const cookie of raw) {
    const pair = cookie.split(";")[0] ?? "";
    const index = pair.indexOf("=");
    if (index === -1) continue;
    if (pair.slice(0, index) === name) return pair.slice(index + 1);
  }
  return undefined;
}

export interface CsrfSession {
  token: string;
  cookie: string;
}

export async function fetchCsrf(path = "/"): Promise<CsrfSession> {
  const response = await app.fetch(new Request(`${BASE}${path}`));
  const token = cookieFrom(response, "po_csrf") ?? "";
  return { token, cookie: `po_csrf=${token}` };
}

export async function postForm(
  path: string,
  data: Record<string, string>,
  cookie: string,
  headers: Record<string, string> = {},
): Promise<Response> {
  return await app.fetch(
    new Request(`${BASE}${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        cookie,
        ...headers,
      },
      body: new URLSearchParams(data).toString(),
    }),
  );
}

export interface LoginResult extends CsrfSession {
  response: Response;
  session: string | undefined;
  cookie: string;
}

export async function login(
  username = ADMIN_USERNAME,
  password = ADMIN_PASSWORD,
): Promise<LoginResult> {
  await ensureAdmin();
  const csrf = await fetchCsrf("/admin/login");
  const response = await postForm(
    "/admin/login",
    { _csrf: csrf.token, username, password },
    csrf.cookie,
  );
  const session = cookieFrom(response, "po_session");
  const cookie = session ? `${csrf.cookie}; po_session=${session}` : csrf.cookie;
  return { ...csrf, response, session, cookie };
}

export interface OrderSeed {
  orderCode: string;
  customerName?: string;
  phoneNumber?: string;
  itemId?: string;
  itemName?: string;
  unitPrice?: number;
  quantity?: number;
  totalPrice?: number;
  status?: "pending" | "confirmed" | "in_production" | "completed" | "cancelled";
  notes?: string;
}

export function insertOrder(seed: OrderSeed): number {
  const now = new Date();
  const row = db
    .insert(orders)
    .values({
      orderCode: seed.orderCode,
      customerName: seed.customerName ?? "Pelanggan Uji",
      phoneNumber: seed.phoneNumber ?? "628111222333",
      email: null,
      itemId: seed.itemId ?? "kaos-premium",
      itemName: seed.itemName ?? "Kaos Premium Combed 30s",
      unitPrice: seed.unitPrice ?? 125_000,
      quantity: seed.quantity ?? 1,
      totalPrice: seed.totalPrice ?? 125_000,
      notes: seed.notes ?? null,
      status: seed.status ?? "pending",
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: orders.id })
    .get();

  if (!row) throw new Error("failed to insert test order");
  return row.id;
}

export function publicOrderPayload(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    customer_name: "Siti Aminah",
    phone_number: "081234567890",
    email: "siti@example.com",
    item_id: "kaos-premium",
    quantity: "2",
    notes: "Ukuran L, warna hitam",
    ...overrides,
  };
}
