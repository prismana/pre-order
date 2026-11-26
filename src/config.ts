export const isProduction = process.env.NODE_ENV === "production";

function resolveSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    if (secret.length < 32) {
      throw new Error("SESSION_SECRET must be at least 32 characters long.");
    }
    return secret;
  }

  if (isProduction) {
    throw new Error("SESSION_SECRET is required in production.");
  }

  console.warn(
    "[config] SESSION_SECRET is not set; using an ephemeral development secret. " +
      "Admin sessions will be invalidated whenever the process restarts.",
  );
  return crypto.randomUUID() + crypto.randomUUID();
}

function resolvePort(): number {
  const raw = Number.parseInt(process.env.PORT ?? "3000", 10);
  return Number.isInteger(raw) && raw > 0 && raw < 65536 ? raw : 3000;
}

export const config = {
  isProduction,
  port: resolvePort(),
  databasePath: process.env.DATABASE_PATH?.trim() || "./data/app.db",
  publicDir: process.env.PUBLIC_DIR?.trim() || "./public",
  sessionSecret: resolveSessionSecret(),
  sessionTtlSeconds: 60 * 60 * 8,
  trustProxy: process.env.TRUST_PROXY === "true",
  adminUsername: process.env.ADMIN_USERNAME?.trim() || "admin",
  adminPassword: process.env.ADMIN_PASSWORD || "admin12345",
} as const;
