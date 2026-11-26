import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { config } from "./config";
import { csrfCookieMiddleware, verifyCsrfMiddleware } from "./lib/csrf";
import type { AppEnv } from "./lib/types";
import { adminRoutes } from "./routes/admin";
import { publicRoutes } from "./routes/public";
import { renderErrorPage } from "./views/error";

const app = new Hono<AppEnv>();

app.use(
  "*",
  secureHeaders({
    strictTransportSecurity: config.isProduction ? "max-age=31536000; includeSubDomains" : false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: "strict-origin-when-cross-origin",
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "'unsafe-eval'",
        "https://cdn.tailwindcss.com",
        "https://cdn.jsdelivr.net",
      ],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
    },
  }),
);

if (!config.isProduction) {
  app.use("*", logger());
}

app.use("*", csrfCookieMiddleware);
app.use("*", verifyCsrfMiddleware);

app.get("/healthz", (c) =>
  c.json({
    ok: true,
    service: "open-pre-order",
    uptimeSeconds: Math.round(process.uptime()),
  }),
);

app.use("/static/*", serveStatic({ root: config.publicDir }));

app.route("/admin", adminRoutes);
app.route("/", publicRoutes);

app.notFound((c) =>
  c.html(
    renderErrorPage({
      status: 404,
      title: "Halaman tidak ditemukan",
      message: "Alamat yang kamu tuju tidak tersedia. Periksa kembali tautannya.",
      csrfToken: c.get("csrfToken"),
    }),
    404,
  ),
);

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.html(
      renderErrorPage({
        status: error.status,
        title: error.status === 403 ? "Akses ditolak" : "Permintaan gagal",
        message: error.message || "Permintaan tidak dapat diproses.",
        csrfToken: c.get("csrfToken"),
      }),
      error.status,
    );
  }

  console.error("[app] unhandled error:", error);
  return c.html(
    renderErrorPage({
      status: 500,
      title: "Terjadi kesalahan",
      message: "Maaf, terjadi kesalahan pada server. Silakan coba beberapa saat lagi.",
      csrfToken: c.get("csrfToken"),
    }),
    500,
  );
});

export { app };

if (import.meta.main) {
  const server = Bun.serve({
    port: config.port,
    fetch: app.fetch,
    development: !config.isProduction,
    error(error) {
      console.error("[server] request failed:", error);
      return new Response("Internal Server Error", { status: 500 });
    },
  });

  console.log(`[app] Open Pre-Order running at ${server.url}`);
  console.log(`[app] Admin login: ${server.url}admin/login`);
}
