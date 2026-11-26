import { and, count, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import { db } from "../db/client";
import { orders, type Order, type OrderStatus } from "../db/schema";
import type { OrderPayload } from "./validation";
import type { StoreSettings } from "./settings";

export class OrderError extends Error {
  readonly status: number;
  readonly field?: string;

  constructor(message: string, status = 422, field?: string) {
    super(message);
    this.name = "OrderError";
    this.status = status;
    this.field = field;
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function randomCode(digits: number): string {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return `PO-${min + (buffer[0]! % (max - min))}`;
}

/** Total quantity reserved by orders that have not been cancelled. */
export function getQuotaUsed(): number {
  const row = db
    .select({ total: sql<number>`coalesce(sum(${orders.quantity}), 0)` })
    .from(orders)
    .where(ne(orders.status, "cancelled"))
    .get();
  return Number(row?.total ?? 0);
}

export interface CreateOrderResult {
  order: Order;
}

/**
 * Creates an order while enforcing the batch quota.
 *
 * The check and the insert happen inside a single synchronous SQLite
 * transaction so two concurrent submissions can never oversell the batch.
 */
export function createOrder(payload: OrderPayload, batch: StoreSettings): CreateOrderResult {
  return db.transaction((tx) => {
    if (!batch.ordersOpen) {
      throw new OrderError("Pre-order sedang ditutup.", 409, "_form");
    }

    const item = batch.items.find((candidate) => candidate.id === payload.item_id);
    if (!item) {
      throw new OrderError("Item yang dipilih tidak tersedia.", 422, "item_id");
    }

    const usedRow = tx
      .select({ total: sql<number>`coalesce(sum(${orders.quantity}), 0)` })
      .from(orders)
      .where(ne(orders.status, "cancelled"))
      .get();
    const used = Number(usedRow?.total ?? 0);
    const remaining = Math.max(0, batch.quota - used);

    if (remaining <= 0) {
      throw new OrderError("Kuota batch sudah penuh.", 409, "_form");
    }
    if (payload.quantity > remaining) {
      throw new OrderError(`Sisa kuota hanya ${remaining} pcs.`, 422, "quantity");
    }

    let orderCode = "";
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const candidate = randomCode(attempt < 20 ? 4 : 6);
      const exists = tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.orderCode, candidate))
        .get();
      if (!exists) {
        orderCode = candidate;
        break;
      }
    }
    if (!orderCode) {
      throw new OrderError("Gagal membuat kode pesanan. Silakan coba lagi.", 500);
    }

    const now = new Date();
    const row = tx
      .insert(orders)
      .values({
        orderCode,
        customerName: payload.customer_name,
        phoneNumber: payload.phone_number,
        email: payload.email ?? null,
        itemId: item.id,
        itemName: item.name,
        unitPrice: item.price,
        quantity: payload.quantity,
        totalPrice: item.price * payload.quantity,
        notes: payload.notes ?? null,
        status: "pending",
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    if (!row) {
      throw new OrderError("Gagal menyimpan pesanan. Silakan coba lagi.", 500);
    }
    return { order: row };
  });
}

export interface OrderFilters {
  q?: string;
  status?: OrderStatus;
  page?: number;
  pageSize?: number;
}

export interface OrderPage {
  rows: Order[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
}

function whereClause(filters: OrderFilters): SQL | undefined {
  const conditions: SQL[] = [];

  if (filters.status) {
    conditions.push(eq(orders.status, filters.status));
  }

  const search = filters.q?.trim();
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    conditions.push(
      sql`(${orders.customerName} LIKE ${pattern} ESCAPE '\\' OR ${orders.orderCode} LIKE ${pattern} ESCAPE '\\' OR ${orders.phoneNumber} LIKE ${pattern} ESCAPE '\\')`,
    );
  }

  if (conditions.length === 0) return undefined;
  return and(...conditions);
}

export function listOrders(filters: OrderFilters): OrderPage {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 10, 1), 100);
  const where = whereClause(filters);

  const totalRow = db.select({ value: count() }).from(orders).where(where).get();
  const total = Number(totalRow?.value ?? 0);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(filters.page ?? 1, 1), pages);

  const rows = db
    .select()
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize)
    .all();

  return { rows, total, page, pages, pageSize };
}

export function exportOrders(filters: OrderFilters): Order[] {
  return db
    .select()
    .from(orders)
    .where(whereClause(filters))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(5000)
    .all();
}

export interface OrderStats {
  totalOrders: number;
  totalItems: number;
  pending: number;
  completed: number;
  cancelled: number;
  revenue: number;
}

export function getOrderStats(): OrderStats {
  const row = db
    .select({
      totalOrders: count(),
      totalItems: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.quantity} else 0 end), 0)`,
      pending: sql<number>`coalesce(sum(case when ${orders.status} = 'pending' then 1 else 0 end), 0)`,
      completed: sql<number>`coalesce(sum(case when ${orders.status} = 'completed' then 1 else 0 end), 0)`,
      cancelled: sql<number>`coalesce(sum(case when ${orders.status} = 'cancelled' then 1 else 0 end), 0)`,
      revenue: sql<number>`coalesce(sum(case when ${orders.status} <> 'cancelled' then ${orders.totalPrice} else 0 end), 0)`,
    })
    .from(orders)
    .get();

  return {
    totalOrders: Number(row?.totalOrders ?? 0),
    totalItems: Number(row?.totalItems ?? 0),
    pending: Number(row?.pending ?? 0),
    completed: Number(row?.completed ?? 0),
    cancelled: Number(row?.cancelled ?? 0),
    revenue: Number(row?.revenue ?? 0),
  };
}

export function getOrderById(id: number): Order | undefined {
  return db.select().from(orders).where(eq(orders.id, id)).get();
}

export function findOrderByPublicId(idOrCode: string): Order | undefined {
  const value = idOrCode.trim();
  if (/^PO-\d{4,8}$/i.test(value)) {
    return db
      .select()
      .from(orders)
      .where(eq(orders.orderCode, value.toUpperCase()))
      .get();
  }
  if (/^\d{1,12}$/.test(value)) {
    return getOrderById(Number(value));
  }
  return undefined;
}

export function updateOrderStatus(id: number, status: OrderStatus): Order | undefined {
  return db
    .update(orders)
    .set({ status, updatedAt: new Date() })
    .where(eq(orders.id, id))
    .returning()
    .get();
}
