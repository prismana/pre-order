import { getConnInfo } from "hono/bun";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { eq, lt } from "drizzle-orm";
import { config } from "../config";
import { db } from "../db/client";
import { sessions, users } from "../db/schema";
import { randomHex, safeEqual } from "./csrf";
import type { AppEnv, AuthUser } from "./types";

export const SESSION_COOKIE = "po_session";

function sign(value: string): string {
  return new Bun.CryptoHasher("sha256", config.sessionSecret).update(value).digest("hex");
}

function hashId(value: string): string {
  return new Bun.CryptoHasher("sha256").update(value).digest("hex");
}

export interface LoadedSession {
  id: string;
  cookieValue: string;
  user: AuthUser;
  expiresAt: Date;
}

export function findUserByUsername(username: string) {
  return db.select().from(users).where(eq(users.username, username)).get();
}

export function startSession(userId: number): { cookieValue: string; expiresAt: Date } {
  const sessionId = randomHex();
  const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);

  db.delete(sessions).where(lt(sessions.expiresAt, new Date())).run();
  db.insert(sessions)
    .values({ id: hashId(sessionId), userId, createdAt: new Date(), expiresAt })
    .run();

  return { cookieValue: `${sessionId}.${sign(sessionId)}`, expiresAt };
}

export function loadSession(cookieValue: string | undefined): LoadedSession | null {
  if (!cookieValue) return null;

  const [sessionId, signature] = cookieValue.split(".");
  if (!sessionId || !signature) return null;
  if (!safeEqual(signature, sign(sessionId))) return null;

  const id = hashId(sessionId);
  const row = db
    .select({
      id: sessions.id,
      expiresAt: sessions.expiresAt,
      userId: users.id,
      username: users.username,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id))
    .get();

  if (!row) return null;

  if (row.expiresAt.getTime() <= Date.now()) {
    db.delete(sessions).where(eq(sessions.id, id)).run();
    return null;
  }

  return {
    id: row.id,
    cookieValue,
    user: { id: row.userId, username: row.username },
    expiresAt: row.expiresAt,
  };
}

export function destroySession(sessionId: string): void {
  db.delete(sessions).where(eq(sessions.id, sessionId)).run();
}

export function setSessionCookie(c: Context<AppEnv>, cookieValue: string, expiresAt: Date): void {
  setCookie(c, SESSION_COOKIE, cookieValue, {
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: config.isProduction,
    expires: expiresAt,
  });
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

/** Protects every `/admin/*` route except the login endpoints. */
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const session = loadSession(getCookie(c, SESSION_COOKIE));

  if (!session) {
    // HTMX partial requests must not be redirected to a full HTML login page,
    // otherwise the login markup would be swapped into a table row.
    if (c.req.header("hx-request") === "true") {
      return c.text("Unauthorized", 401);
    }

    const url = new URL(c.req.url);
    const nextPath = `${url.pathname}${url.search}`;
    return c.redirect(`/admin/login?next=${encodeURIComponent(nextPath)}`);
  }

  const remainingMs = session.expiresAt.getTime() - Date.now();
  if (remainingMs < (config.sessionTtlSeconds * 1000) / 3) {
    const expiresAt = new Date(Date.now() + config.sessionTtlSeconds * 1000);
    db.update(sessions).set({ expiresAt }).where(eq(sessions.id, session.id)).run();
    setSessionCookie(c, session.cookieValue, expiresAt);
  }

  c.set("user", session.user);
  c.set("sessionId", session.id);
  await next();
};

export function clientIp(c: Context<AppEnv>): string {
  if (config.trustProxy) {
    const forwarded = c.req.header("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, passwordHash);
  } catch {
    return false;
  }
}

let dummyHash: string | null = null;

/** Equalises timing when the username does not exist. */
export async function burnPasswordCheck(password: string): Promise<void> {
  dummyHash ??= await Bun.password.hash("timing-equalisation-placeholder");
  try {
    await Bun.password.verify(password, dummyHash);
  } catch {
    // ignored
  }
}
