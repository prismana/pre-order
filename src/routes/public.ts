import { Hono } from "hono";
import type { Context } from "hono";
import { getQuotaUsed, createOrder, findOrderByPublicId, OrderError } from "../lib/orders";
import { getSettings } from "../lib/settings";
import { fieldErrors, orderPayloadSchema } from "../lib/validation";
import { formBody, formString } from "../lib/csrf";
import { rateLimit } from "../lib/rate-limit";
import { clientIp } from "../lib/auth";
import type { AppEnv } from "../lib/types";
import { renderHome } from "../views/home";
import type { HomeFormValues } from "../views/home-form";
import { renderOrderSuccess } from "../views/order-success";
import { renderErrorPage } from "../views/error";

export const publicRoutes = new Hono<AppEnv>();

const EMPTY_VALUES: HomeFormValues = {
  customerName: "",
  phoneNumber: "",
  email: "",
  itemId: "",
  quantity: "1",
  notes: "",
};

function valuesFrom(body: Record<string, string | File>): HomeFormValues {
  return {
    customerName: formString(body, "customer_name").slice(0, 120),
    phoneNumber: formString(body, "phone_number").slice(0, 32),
    email: formString(body, "email").slice(0, 200),
    itemId: formString(body, "item_id").slice(0, 60),
    quantity: formString(body, "quantity").slice(0, 4),
    notes: formString(body, "notes").slice(0, 600),
  };
}

function renderHomePage(
  c: Context<AppEnv>,
  options: {
    values?: HomeFormValues;
    errors?: Record<string, string>;
    formError?: string;
  } = {},
): string {
  const settings = getSettings();
  const used = getQuotaUsed();
  const remaining = Math.max(0, settings.quota - used);

  return renderHome({
    settings,
    used,
    remaining,
    csrfToken: c.get("csrfToken"),
    values: options.values ?? EMPTY_VALUES,
    errors: options.errors,
    formError: options.formError,
  });
}

publicRoutes.get("/", (c) => c.html(renderHomePage(c)));

publicRoutes.get("/orders", (c) => c.redirect("/", 307));

publicRoutes.post("/orders", async (c) => {
  const body = formBody(c);
  const values = valuesFrom(body);

  // Honeypot: real users never fill this hidden field.
  if (formString(body, "_gotcha").trim() !== "") {
    return c.html(
      renderErrorPage({
        status: 400,
        title: "Permintaan tidak valid",
        message: "Formulir tidak dapat diproses. Muat ulang halaman lalu coba lagi.",
        csrfToken: c.get("csrfToken"),
      }),
      400,
    );
  }

  const limit = rateLimit(`order:${clientIp(c)}`, 30, 10 * 60 * 1000);
  if (!limit.ok) {
    return c.html(
      renderErrorPage({
        status: 429,
        title: "Terlalu banyak percobaan",
        message: `Kamu mengirim terlalu banyak pesanan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
        csrfToken: c.get("csrfToken"),
      }),
      429,
    );
  }

  const parsed = orderPayloadSchema.safeParse({
    customer_name: values.customerName,
    phone_number: values.phoneNumber,
    email: values.email,
    item_id: values.itemId,
    quantity: Number(values.quantity.trim()),
    notes: values.notes,
  });

  if (!parsed.success) {
    const errors = fieldErrors(parsed.error);
    if (!/^\d{1,2}$/.test(values.quantity.trim())) {
      errors.quantity = "Jumlah harus berupa angka 1–50";
    }
    return c.html(
      renderHomePage(c, {
        values,
        errors,
        formError: errors._form,
      }),
      422,
    );
  }

  try {
    const { order } = createOrder(parsed.data, getSettings());
    return c.redirect(`/order-success/${encodeURIComponent(order.orderCode)}`, 303);
  } catch (error) {
    if (error instanceof OrderError) {
      const errors: Record<string, string> = {};
      if (error.field && error.field !== "_form") errors[error.field] = error.message;
      return c.html(
        renderHomePage(c, {
          values,
          errors,
          formError: error.field === "_form" ? error.message : undefined,
        }),
        (error.status === 409 || error.status === 422 ? error.status : 500) as 409 | 422 | 500,
      );
    }
    throw error;
  }
});

publicRoutes.get("/order-success/:id", (c) => {
  const order = findOrderByPublicId(c.req.param("id"));

  if (!order) {
    return c.html(
      renderErrorPage({
        status: 404,
        title: "Pesanan tidak ditemukan",
        message: "Kode pesanan tidak dikenali. Periksa kembali kode yang kamu simpan.",
        csrfToken: c.get("csrfToken"),
      }),
      404,
    );
  }

  return c.html(renderOrderSuccess(order, getSettings(), c.get("csrfToken")));
});
