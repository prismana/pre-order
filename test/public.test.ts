import { beforeEach, describe, expect, test } from "bun:test";
import {
  BASE,
  app,
  db,
  fetchCsrf,
  orders,
  postForm,
  publicOrderPayload,
  resetData,
  updateSettings,
} from "./helpers";

beforeEach(() => {
  resetData();
});

describe("public pre-order page", () => {
  test("renders the active batch with quota and form", async () => {
    const response = await app.fetch(new Request(`${BASE}/`));
    expect(response.status).toBe(200);

    const html = await response.text();
    expect(html).toContain("Batch Pre-Order #1");
    expect(html).toContain("Formulir pre-order");
    expect(html).toContain('id="preorder-config"');
    expect(html).toContain("Pre-order dibuka");
    expect(html).toContain("Belum dipilih");
  });

  test("health check responds with JSON", async () => {
    const response = await app.fetch(new Request(`${BASE}/healthz`));
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { ok: boolean };
    expect(payload.ok).toBe(true);
  });

  test("unknown success code returns 404", async () => {
    const response = await app.fetch(new Request(`${BASE}/order-success/PO-9999`));
    expect(response.status).toBe(404);
    expect(await response.text()).toContain("Pesanan tidak ditemukan");
  });
});

describe("order submission", () => {
  test("creates an order and redirects to the success screen", async () => {
    const csrf = await fetchCsrf("/");
    const response = await postForm("/orders", { _csrf: csrf.token, ...publicOrderPayload() }, csrf.cookie);

    expect(response.status).toBe(303);
    const location = response.headers.get("location") ?? "";
    expect(location).toMatch(/^\/order-success\/PO-\d{4,8}$/);

    const rows = db.select().from(orders).all();
    expect(rows).toHaveLength(1);
    const order = rows[0]!;
    expect(order.customerName).toBe("Siti Aminah");
    expect(order.phoneNumber).toBe("6281234567890");
    expect(order.quantity).toBe(2);
    expect(order.totalPrice).toBe(250_000);
    expect(order.status).toBe("pending");

    const success = await app.fetch(new Request(`${BASE}${location}`));
    expect(success.status).toBe(200);
    const html = await success.text();
    expect(html).toContain(order.orderCode);
    expect(html).toContain("Konfirmasi via WhatsApp");
    expect(html).toContain("Siti Aminah");
  });

  test("rejects submissions without a CSRF token", async () => {
    const response = await app.fetch(
      new Request(`${BASE}/orders`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(publicOrderPayload()).toString(),
      }),
    );

    expect(response.status).toBe(403);
    expect(await response.text()).toContain("Token keamanan tidak cocok");
    expect(db.select().from(orders).all()).toHaveLength(0);
  });

  test("rejects an invalid phone number and keeps the entered name", async () => {
    const csrf = await fetchCsrf("/");
    const response = await postForm(
      "/orders",
      { _csrf: csrf.token, ...publicOrderPayload({ phone_number: "12345" }) },
      csrf.cookie,
    );

    expect(response.status).toBe(422);
    const html = await response.text();
    expect(html).toContain("Nomor WhatsApp tidak valid");
    expect(html).toContain("Siti Aminah");
    expect(db.select().from(orders).all()).toHaveLength(0);
  });

  test("enforces the remaining quota", async () => {
    updateSettings({ batch_quota: "1" });
    const csrf = await fetchCsrf("/");

    const tooMany = await postForm(
      "/orders",
      { _csrf: csrf.token, ...publicOrderPayload({ quantity: "2" }) },
      csrf.cookie,
    );
    expect(tooMany.status).toBe(422);
    expect(await tooMany.text()).toContain("Sisa kuota hanya 1 pcs");

    const first = await postForm(
      "/orders",
      { _csrf: csrf.token, ...publicOrderPayload({ quantity: "1" }) },
      csrf.cookie,
    );
    expect(first.status).toBe(303);

    const second = await postForm(
      "/orders",
      { _csrf: csrf.token, ...publicOrderPayload({ customer_name: "Budi Santoso" }) },
      csrf.cookie,
    );
    expect(second.status).toBe(409);
    expect(await second.text()).toContain("Kuota batch sudah penuh");
    expect(db.select().from(orders).all()).toHaveLength(1);
  });

  test("blocks submissions while pre-order is closed", async () => {
    updateSettings({ orders_open: "false" });
    const page = await app.fetch(new Request(`${BASE}/`));
    expect(await page.text()).toContain("Pre-order ditutup");

    const csrf = await fetchCsrf("/");
    const response = await postForm("/orders", { _csrf: csrf.token, ...publicOrderPayload() }, csrf.cookie);
    expect(response.status).toBe(409);
    expect(await response.text()).toContain("Pre-order sedang ditutup");
  });

  test("silently rejects honeypot submissions", async () => {
    const csrf = await fetchCsrf("/");
    const response = await postForm(
      "/orders",
      { _csrf: csrf.token, ...publicOrderPayload(), _gotcha: "https://spam.example" },
      csrf.cookie,
    );

    expect(response.status).toBe(400);
    expect(db.select().from(orders).all()).toHaveLength(0);
  });
});
