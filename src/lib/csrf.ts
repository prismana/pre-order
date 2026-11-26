import { timingSafeEqual } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { config } from "../config";
import type { AppEnv } from "./types";
import { renderErrorPage } from "../views/error";

export const CSRF_COOKIE = "po_csrf";
const CSRF_PATTERN = /^[a-f0-9]{64}$/;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function randomHex(bytes = 32): string {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * Double-submit-cookie CSRF defence:
 * a random token lives in an HttpOnly cookie and must be echoed back in the
 * form body (`_csrf`) or the `X-CSRF-Token` header (used by HTMX).
 */
export const csrfCookieMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  let token = getCookie(c, CSRF_COOKIE);

  if (!token || !CSRF_PATTERN.test(token)) {
    token = randomHex();
    setCookie(c, CSRF_COOKIE, token, {
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
      secure: config.isProduction,
      maxAge: 60 * 60 * 24 * 7,
    });
  }

  c.set("csrfToken", token);
  await next();
};

export const verifyCsrfMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!UNSAFE_METHODS.has(c.req.method)) return next();

  const expected = getCookie(c, CSRF_COOKIE) ?? "";
  let provided = c.req.header("x-csrf-token") ?? "";
  const contentType = c.req.header("content-type") ?? "";

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const body = await c.req.parseBody();
    c.set("formBody", body);
    if (!provided && typeof body._csrf === "string") provided = body._csrf;
  }

  const origin = c.req.header("origin");
  if (origin) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = "";
    }
    const requestHost = c.req.header("host") ?? new URL(c.req.url).host;
    if (!originHost || originHost !== requestHost) {
      return c.html(
        renderErrorPage({
          status: 403,
          title: "Permintaan ditolak",
          message: "Origin permintaan tidak valid. Muat ulang halaman lalu coba lagi.",
          csrfToken: c.get("csrfToken"),
        }),
        403,
      );
    }
  }

  if (!CSRF_PATTERN.test(provided) || !safeEqual(provided, expected)) {
    return c.html(
      renderErrorPage({
        status: 403,
        title: "Sesi formulir kedaluwarsa",
        message: "Token keamanan tidak cocok. Muat ulang halaman lalu kirim ulang formulir.",
        csrfToken: c.get("csrfToken"),
      }),
      403,
    );
  }

  return next();
};

/** Returns the already-parsed form body (populated by the CSRF middleware). */
export function formBody(c: Context<AppEnv>): Record<string, string | File> {
  return c.get("formBody") ?? {};
}

/** Safely reads a form value as a trimmed string. */
export function formString(body: Record<string, string | File>, key: string): string {
  const value = body[key];
  return typeof value === "string" ? value : "";
}
