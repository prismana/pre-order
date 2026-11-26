import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { ORDER_STATUSES, type OrderStatus } from "../db/schema";
import {
  burnPasswordCheck,
  clearSessionCookie,
  clientIp,
  destroySession,
  findUserByUsername,
  loadSession,
  requireAdmin,
  SESSION_COOKIE,
  setSessionCookie,
  startSession,
  verifyPassword,
} from "../lib/auth";
import { formBody, formString } from "../lib/csrf";
import { ordersToCsv } from "../lib/csv";
import { statusLabel, todayIso } from "../lib/format";
import {
  exportOrders,
  getOrderById,
  getOrderStats,
  getQuotaUsed,
  listOrders,
  updateOrderStatus,
} from "../lib/orders";
import { rateLimit, resetRateLimit } from "../lib/rate-limit";
import { getSettings, updateSettings, type StoreSettings } from "../lib/settings";
import type { AppEnv, AuthUser } from "../lib/types";
import {
  fieldErrors,
  loginSchema,
  orderStatusSchema,
  settingsPayloadSchema,
} from "../lib/validation";
import { renderDashboard, renderFlashOob, renderOrderRow } from "../views/dashboard";
import { renderErrorPage } from "../views/error";
import { renderLogin } from "../views/login";
import { renderSettings, type SettingsFormValues } from "../views/settings";

export const adminRoutes = new Hono<AppEnv>();

function safeNextPath(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  if (!/^\/admin(?:\/[^\s\\]*)?(?:\?[^\s\\]*)?$/.test(raw)) return undefined;
  if (raw.startsWith("//") || raw.startsWith("/admin/login")) return undefined;
  return raw;
}

function appendQuery(path: string, params: Record<string, string | undefined>): string {
  const [pathname, existing = ""] = path.split("?");
  const search = new URLSearchParams(existing);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") search.delete(key);
    else search.set(key, value);
  }
  const query = search.toString();
  return query ? `${pathname}?${query}` : (pathname ?? path);
}

adminRoutes.get("/login", (c) => {
  const session = loadSession(getCookie(c, SESSION_COOKIE));
  if (session) return c.redirect("/admin/dashboard", 302);

  const settings = getSettings();
  return c.html(
    renderLogin({
      csrfToken: c.get("csrfToken"),
      next: safeNextPath(c.req.query("next")),
      storeName: settings.storeName,
    }),
  );
});

adminRoutes.post("/login", async (c) => {
  const body = formBody(c);
  const username = formString(body, "username").slice(0, 60);
  const password = formString(body, "password").slice(0, 200);
  const next = safeNextPath(formString(body, "next"));
  const settings = getSettings();

  const limiterKey = `login:${clientIp(c)}:${username.trim().toLowerCase()}`;
  const limit = rateLimit(limiterKey, 8, 5 * 60 * 1000);
  if (!limit.ok) {
    return c.html(
      renderLogin({
        csrfToken: c.get("csrfToken"),
        error: `Terlalu banyak percobaan login. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        username,
        next,
        storeName: settings.storeName,
      }),
      429,
    );
  }

  const parsed = loginSchema.safeParse({ username, password });
  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    return c.html(
      renderLogin({
        csrfToken: c.get("csrfToken"),
        error: errors._form ?? Object.values(errors)[0] ?? "Data login tidak valid.",
        username,
        next,
        storeName: settings.storeName,
      }),
      422,
    );
  }

  const user = findUserByUsername(parsed.data.username);
  const passwordOk = user
    ? await verifyPassword(parsed.data.password, user.passwordHash)
    : (await burnPasswordCheck(parsed.data.password), false);

  if (!user || !passwordOk) {
    return c.html(
      renderLogin({
        csrfToken: c.get("csrfToken"),
        error: "Username atau password salah.",
        username: parsed.data.username,
        next,
        storeName: settings.storeName,
      }),
      401,
    );
  }

  const session = startSession(user.id);
  setSessionCookie(c, session.cookieValue, session.expiresAt);
  resetRateLimit(limiterKey);

  return c.redirect(next ?? "/admin/dashboard", 303);
});

// Every route below this point requires a valid admin session.
adminRoutes.use("/dashboard", requireAdmin);
adminRoutes.use("/orders/*", requireAdmin);
adminRoutes.use("/settings", requireAdmin);
adminRoutes.use("/logout", requireAdmin);

adminRoutes.get("/", (c) => c.redirect("/admin/dashboard"));

adminRoutes.post("/logout", (c) => {
  const sessionId = c.get("sessionId");
  if (sessionId) destroySession(sessionId);
  clearSessionCookie(c);
  return c.redirect("/admin/login", 303);
});

function dashboardNotice(query: Record<string, string>): { kind: "success" | "error" | "info"; message: string } | undefined {
  if (query.updated) {
    return { kind: "success", message: `Status pesanan ${query.updated} berhasil diperbarui.` };
  }
  if (query.error === "quota") {
    return {
      kind: "error",
      message: "Kuota batch tidak mencukupi untuk mengaktifkan pesanan ini. Batalkan pesanan lain atau naikkan kuota.",
    };
  }
  if (query.error === "invalid") {
    return { kind: "error", message: "Status yang dikirim tidak valid." };
  }
  if (query.error === "notfound") {
    return { kind: "error", message: "Pesanan tidak ditemukan." };
  }
  return undefined;
}

adminRoutes.get("/dashboard", (c) => {
  const q = (c.req.query("q") ?? "").slice(0, 80);
  const statusParam = c.req.query("status") ?? "";
  const status = (ORDER_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as OrderStatus)
    : "";

  const pageSizeParam = Number.parseInt(c.req.query("pageSize") ?? "10", 10);
  const pageSize = [10, 25, 50].includes(pageSizeParam) ? pageSizeParam : 10;
  const pageParam = Number.parseInt(c.req.query("page") ?? "1", 10);
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  const settings = getSettings();
  const used = getQuotaUsed();
  const pageData = listOrders({ q, status: status || undefined, page, pageSize });

  const body = renderDashboard({
    user: c.get("user") as AuthUser,
    csrfToken: c.get("csrfToken"),
    settings,
    stats: getOrderStats(),
    page: pageData,
    filters: { q, status, page: pageData.page, pageSize },
    used,
    remaining: Math.max(0, settings.quota - used),
    notice: dashboardNotice({
      updated: c.req.query("updated") ?? "",
      error: c.req.query("error") ?? "",
    }),
  });

  return c.html(body);
});

adminRoutes.get("/orders/export.csv", (c) => {
  const q = (c.req.query("q") ?? "").slice(0, 80);
  const statusParam = c.req.query("status") ?? "";
  const status = (ORDER_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as OrderStatus)
    : "";

  const rows = exportOrders({ q, status: status || undefined });
  const csv = ordersToCsv(rows);

  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header("Content-Disposition", `attachment; filename="pre-orders-${todayIso()}.csv"`);
  c.header("Cache-Control", "no-store");
  return c.body(`\uFEFF${csv}`);
});

function protectedRedirect(raw: string | undefined): string {
  if (raw && raw.startsWith("/admin/dashboard") && !raw.startsWith("//")) return raw;
  return "/admin/dashboard";
}

adminRoutes.post("/orders/:id/status", (c) => {
  const isHtmx = c.req.header("hx-request") === "true";
  const settings = getSettings();
  const body = formBody(c);

  const id = Number.parseInt(c.req.param("id"), 10);
  const existing = Number.isInteger(id) && id > 0 ? getOrderById(id) : undefined;

  const respond = (
    notice: { kind: "success" | "error" | "info"; message: string },
    redirectTo: string,
    errorCode: "quota" | "invalid" | "notfound" = "invalid",
    rowOrder = existing,
  ) => {
    if (isHtmx) {
      const row = rowOrder
        ? renderOrderRow(rowOrder, {
            csrfToken: c.get("csrfToken"),
            storeName: settings.storeName,
            redirectTo: redirectTo === "/admin/dashboard" ? undefined : redirectTo,
          })
        : `<tr><td colspan="8" class="px-4 py-6 text-center text-sm font-semibold text-rose-600">Pesanan tidak ditemukan.</td></tr>`;
      return c.html(`${renderFlashOob(notice)}${row}`);
    }
    const param =
      notice.kind === "success"
        ? { updated: existing?.orderCode ?? "" }
        : { error: errorCode };
    return c.redirect(appendQuery(redirectTo, param), 303);
  };

  const redirectTo = protectedRedirect(formString(body, "redirect_to"));

  if (!existing) {
    return respond(
      { kind: "error", message: "Pesanan tidak ditemukan." },
      redirectTo,
      "notfound",
    );
  }

  const statusParsed = orderStatusSchema.safeParse(formString(body, "status").trim());
  if (!statusParsed.success) {
    return respond(
      { kind: "error", message: `Status tidak valid: ${formString(body, "status")}` },
      `/admin/dashboard`,
    );
  }

  const nextStatus = statusParsed.data;

  if (existing.status === "cancelled" && nextStatus !== "cancelled") {
    const used = getQuotaUsed();
    if (used + existing.quantity > settings.quota) {
      return respond(
        {
          kind: "error",
          message: `Kuota tidak mencukupi: sisa ${Math.max(0, settings.quota - used)} pcs, pesanan ini butuh ${existing.quantity} pcs.`,
        },
        redirectTo,
        "quota",
      );
    }
  }

  const updated = updateOrderStatus(existing.id, nextStatus);
  if (!updated) {
    return respond({ kind: "error", message: "Pesanan tidak ditemukan." }, redirectTo);
  }

  return respond(
    {
      kind: "success",
      message: `Status ${updated.orderCode} diubah menjadi ${statusLabel(updated.status)}.`,
    },
    redirectTo,
    "invalid",
    updated,
  );
});

function settingsValuesFrom(settings: StoreSettings): SettingsFormValues {
  return {
    storeName: settings.storeName,
    batchName: settings.batchName,
    batchDescription: settings.batchDescription,
    targetDate: settings.targetDate,
    quota: String(settings.quota),
    whatsappNumber: settings.whatsappNumber,
    ordersOpen: settings.ordersOpen,
    itemsJson: JSON.stringify(settings.items, null, 2),
  };
}

function settingsValuesFromBody(body: Record<string, string | File>): SettingsFormValues {
  return {
    storeName: formString(body, "store_name").slice(0, 80),
    batchName: formString(body, "batch_name").slice(0, 100),
    batchDescription: formString(body, "batch_description").slice(0, 400),
    targetDate: formString(body, "batch_target_date").slice(0, 10),
    quota: formString(body, "batch_quota").slice(0, 7),
    whatsappNumber: formString(body, "whatsapp_number").slice(0, 32),
    ordersOpen: formString(body, "orders_open") === "true",
    itemsJson: formString(body, "items").slice(0, 20_000),
  };
}

adminRoutes.get("/settings", (c) => {
  const settings = getSettings();
  const used = getQuotaUsed();

  return c.html(
    renderSettings({
      user: c.get("user") as AuthUser,
      csrfToken: c.get("csrfToken"),
      settings,
      used,
      remaining: Math.max(0, settings.quota - used),
      values: settingsValuesFrom(settings),
      saved: c.req.query("saved") === "1",
    }),
  );
});

adminRoutes.post("/settings", (c) => {
  const body = formBody(c);
  const values = settingsValuesFromBody(body);
  const settings = getSettings();
  const used = getQuotaUsed();

  const parsed = settingsPayloadSchema.safeParse({
    store_name: values.storeName,
    batch_name: values.batchName,
    batch_description: values.batchDescription,
    batch_target_date: values.targetDate,
    batch_quota: Number(values.quota.trim()),
    whatsapp_number: values.whatsappNumber,
    items: values.itemsJson,
  });

  if (!parsed.success) {
    return c.html(
      renderSettings({
        user: c.get("user") as AuthUser,
        csrfToken: c.get("csrfToken"),
        settings,
        used,
        remaining: Math.max(0, settings.quota - used),
        values,
        errors: fieldErrors(parsed.error),
      }),
      422,
    );
  }

  const data = parsed.data;
  updateSettings({
    store_name: data.store_name,
    batch_name: data.batch_name,
    batch_description: data.batch_description,
    batch_target_date: data.batch_target_date,
    batch_quota: String(data.batch_quota),
    whatsapp_number: data.whatsapp_number,
    orders_open: values.ordersOpen ? "true" : "false",
    items: JSON.stringify(data.items),
  });

  return c.redirect("/admin/settings?saved=1", 303);
});

adminRoutes.notFound((c) =>
  c.html(
    renderErrorPage({
      status: 404,
      title: "Halaman admin tidak ditemukan",
      message: `Alamat ${c.req.path} tidak tersedia di panel admin.`,
      csrfToken: c.get("csrfToken"),
    }),
    404,
  ),
);
