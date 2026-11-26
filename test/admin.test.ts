import { beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  BASE,
  ADMIN_USERNAME,
  app,
  db,
  ensureAdmin,
  fetchCsrf,
  insertOrder,
  login,
  orders,
  postForm,
  resetData,
  sessions,
  settings,
  updateSettings,
} from "./helpers";

beforeAll(async () => {
  await ensureAdmin();
});

beforeEach(() => {
  resetData();
});

async function withCookies(path: string, cookie: string): Promise<Response> {
  return app.fetch(new Request(`${BASE}${path}`, { headers: { cookie } }));
}

describe("admin authentication", () => {
  test("renders the login page", async () => {
    const response = await app.fetch(new Request(`${BASE}/admin/login`));
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Masuk ke dashboard");
    expect(html).toContain('name="_csrf"');
  });

  test("redirects anonymous users away from protected pages", async () => {
    for (const path of ["/admin/dashboard", "/admin/settings", "/admin/orders/export.csv"]) {
      const response = await app.fetch(new Request(`${BASE}${path}`));
      expect(response.status).toBe(302);
      expect(response.headers.get("location") ?? "").toContain("/admin/login");
    }
  });

  test("rejects a wrong password with a generic message", async () => {
    const csrf = await fetchCsrf("/admin/login");
    const response = await postForm(
      "/admin/login",
      { _csrf: csrf.token, username: ADMIN_USERNAME, password: "wrong-password" },
      csrf.cookie,
    );

    expect(response.status).toBe(401);
    const html = await response.text();
    expect(html).toContain("Username atau password salah");
    expect(html).not.toContain("password tidak ditemukan");
    expect(db.select().from(sessions).all()).toHaveLength(0);
  });

  test("returns 401 for unauthenticated HTMX partial requests", async () => {
    const csrf = await fetchCsrf("/admin/login");
    const response = await postForm(
      "/admin/orders/1/status",
      { _csrf: csrf.token, status: "confirmed" },
      csrf.cookie,
      { "HX-Request": "true" },
    );

    expect(response.status).toBe(401);
  });

  test("logs in, sets a session cookie, and opens the dashboard", async () => {
    insertOrder({ orderCode: "PO-2001", customerName: "Rina Kartika", quantity: 2, totalPrice: 250_000 });

    const result = await login();
    expect(result.response.status).toBe(303);
    expect(result.response.headers.get("location")).toBe("/admin/dashboard");
    expect(result.session).toBeTruthy();

    const dashboard = await withCookies("/admin/dashboard", result.cookie);
    expect(dashboard.status).toBe(200);

    const html = await dashboard.text();
    expect(html).toContain("Total Orders");
    expect(html).toContain("PO-2001");
    expect(html).toContain("Rina Kartika");
    expect(html).toContain("Chat via WA");
    expect(db.select().from(sessions).all()).toHaveLength(1);
  });

  test("logs out and invalidates the session", async () => {
    const result = await login();
    const logout = await postForm("/admin/logout", { _csrf: result.token }, result.cookie);

    expect(logout.status).toBe(303);
    expect(logout.headers.get("location")).toBe("/admin/login");
    expect(db.select().from(sessions).all()).toHaveLength(0);

    const dashboard = await withCookies("/admin/dashboard", result.cookie);
    expect(dashboard.status).toBe(302);
  });
});

describe("dashboard", () => {
  test("filters orders by name and order code", async () => {
    insertOrder({ orderCode: "PO-3001", customerName: "Dewi Lestari" });
    insertOrder({ orderCode: "PO-3002", customerName: "Agus Salim" });

    const result = await login();

    const byName = await withCookies("/admin/dashboard?q=Dewi", result.cookie);
    const nameHtml = await byName.text();
    expect(nameHtml).toContain("PO-3001");
    expect(nameHtml).not.toContain("PO-3002");

    const byCode = await withCookies("/admin/dashboard?q=PO-3002", result.cookie);
    expect(await byCode.text()).toContain("PO-3002");

    const empty = await withCookies("/admin/dashboard?q=tidak-ada", result.cookie);
    expect(await empty.text()).toContain("Belum ada pesanan yang cocok");
  });

  test("updates an order status through a normal form post", async () => {
    const id = insertOrder({ orderCode: "PO-3100" });
    const result = await login();

    const response = await postForm(
      `/admin/orders/${id}/status`,
      { _csrf: result.token, status: "confirmed", redirect_to: "/admin/dashboard" },
      result.cookie,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location") ?? "").toContain("updated=PO-3100");

    const row = db.select().from(orders).all().find((order) => order.id === id);
    expect(row?.status).toBe("confirmed");

    const dashboard = await withCookies("/admin/dashboard?updated=PO-3100", result.cookie);
    expect(await dashboard.text()).toContain("Status pesanan PO-3100 berhasil diperbarui");
  });

  test("returns an HTMX row fragment when requested", async () => {
    const id = insertOrder({ orderCode: "PO-3200", status: "pending" });
    const result = await login();

    const response = await postForm(
      `/admin/orders/${id}/status`,
      { _csrf: result.token, status: "in_production", redirect_to: "/admin/dashboard" },
      result.cookie,
      { "HX-Request": "true" },
    );

    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain(`id="order-${id}"`);
    expect(html).toContain('hx-swap-oob="true"');
    expect(html).toContain("In Production");
    expect(db.select().from(orders).all().find((order) => order.id === id)?.status).toBe("in_production");
  });

  test("rejects an invalid status without changing the order", async () => {
    const id = insertOrder({ orderCode: "PO-3300", status: "pending" });
    const result = await login();

    const response = await postForm(
      `/admin/orders/${id}/status`,
      { _csrf: result.token, status: "shipped" },
      result.cookie,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location") ?? "").toContain("error=invalid");
    expect(db.select().from(orders).all().find((order) => order.id === id)?.status).toBe("pending");
  });

  test("prevents reactivating a cancelled order beyond the quota", async () => {
    updateSettings({ batch_quota: "1" });
    const cancelledId = insertOrder({ orderCode: "PO-3400", quantity: 1, status: "cancelled" });
    insertOrder({ orderCode: "PO-3401", quantity: 1, status: "confirmed" });

    const result = await login();
    const response = await postForm(
      `/admin/orders/${cancelledId}/status`,
      { _csrf: result.token, status: "pending", redirect_to: "/admin/dashboard" },
      result.cookie,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location") ?? "").toContain("error=quota");
    expect(db.select().from(orders).all().find((order) => order.id === cancelledId)?.status).toBe(
      "cancelled",
    );

    const dashboard = await withCookies("/admin/dashboard?error=quota", result.cookie);
    expect(await dashboard.text()).toContain("Kuota batch tidak mencukupi");
  });

  test("exports the filtered order list as CSV", async () => {
    insertOrder({ orderCode: "PO-3501", customerName: "Export Satu" });
    insertOrder({ orderCode: "PO-3502", customerName: "Export Dua" });
    const result = await login();

    const response = await withCookies("/admin/orders/export.csv?q=PO-3501", result.cookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type") ?? "").toContain("text/csv");
    expect(response.headers.get("content-disposition") ?? "").toContain("attachment");

    const csv = await response.text();
    expect(csv).toContain("Order ID,Customer Name");
    expect(csv).toContain("PO-3501");
    expect(csv).toContain("Export Satu");
    expect(csv).not.toContain("PO-3502");
  });
});

describe("settings", () => {
  test("updates store and batch settings", async () => {
    const result = await login();

    const response = await postForm(
      "/admin/settings",
      {
        _csrf: result.token,
        store_name: "Toko Uji",
        batch_name: "Batch Uji",
        batch_description: "Deskripsi batch pengujian yang cukup panjang.",
        batch_target_date: "2027-01-31",
        batch_quota: "50",
        whatsapp_number: "081298765432",
        orders_open: "true",
        items: JSON.stringify([{ id: "kaos-baru", name: "Kaos Baru", price: 99_000 }]),
      },
      result.cookie,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/settings?saved=1");

    const home = await app.fetch(new Request(`${BASE}/`));
    const html = await home.text();
    expect(html).toContain("Toko Uji");
    expect(html).toContain("Batch Uji");
    expect(html).toContain("Kaos Baru");

    const storedPhone = db
      .select()
      .from(settings)
      .all()
      .find((row) => row.key === "whatsapp_number");
    expect(storedPhone?.value).toBe("6281298765432");
  });

  test("rejects malformed item JSON", async () => {
    const result = await login();

    const response = await postForm(
      "/admin/settings",
      {
        _csrf: result.token,
        store_name: "Toko Uji",
        batch_name: "Batch Uji",
        batch_description: "Deskripsi batch pengujian yang cukup panjang.",
        batch_target_date: "2027-01-31",
        batch_quota: "50",
        whatsapp_number: "",
        orders_open: "true",
        items: "{not-json",
      },
      result.cookie,
    );

    expect(response.status).toBe(422);
    expect(await response.text()).toContain("Format JSON item tidak valid");
  });
});
