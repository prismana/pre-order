/**
 * Migrations are kept in TypeScript (instead of loose `.sql` files) so that
 * `bun build` produces a single self-contained bundle.
 */
export interface Migration {
  name: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    name: "0001_init",
    sql: `
CREATE TABLE \`users\` (
  \`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  \`username\` text NOT NULL,
  \`password_hash\` text NOT NULL,
  \`created_at\` integer DEFAULT (unixepoch()) NOT NULL
);
CREATE UNIQUE INDEX \`users_username_unique\` ON \`users\` (\`username\`);

CREATE TABLE \`sessions\` (
  \`id\` text PRIMARY KEY NOT NULL,
  \`user_id\` integer NOT NULL,
  \`created_at\` integer DEFAULT (unixepoch()) NOT NULL,
  \`expires_at\` integer NOT NULL,
  FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX \`sessions_user_id_idx\` ON \`sessions\` (\`user_id\`);
CREATE INDEX \`sessions_expires_at_idx\` ON \`sessions\` (\`expires_at\`);

CREATE TABLE \`orders\` (
  \`id\` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  \`order_code\` text NOT NULL,
  \`customer_name\` text NOT NULL,
  \`phone_number\` text NOT NULL,
  \`email\` text,
  \`item_id\` text NOT NULL,
  \`item_name\` text NOT NULL,
  \`unit_price\` integer DEFAULT 0 NOT NULL,
  \`quantity\` integer NOT NULL,
  \`total_price\` integer DEFAULT 0 NOT NULL,
  \`notes\` text,
  \`status\` text DEFAULT 'pending' NOT NULL,
  \`created_at\` integer DEFAULT (unixepoch()) NOT NULL,
  \`updated_at\` integer DEFAULT (unixepoch()) NOT NULL
);
CREATE UNIQUE INDEX \`orders_order_code_unique\` ON \`orders\` (\`order_code\`);
CREATE INDEX \`orders_status_idx\` ON \`orders\` (\`status\`);
CREATE INDEX \`orders_created_at_idx\` ON \`orders\` (\`created_at\`);

CREATE TABLE \`settings\` (
  \`key\` text PRIMARY KEY NOT NULL,
  \`value\` text NOT NULL,
  \`updated_at\` integer DEFAULT (unixepoch()) NOT NULL
);
`,
  },
];
