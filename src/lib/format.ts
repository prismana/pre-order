import type { OrderStatus } from "../db/schema";
import type { Order } from "../db/schema";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export function formatIDR(value: number): string {
  return idrFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatDate(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return "-";
  return dateFormatter.format(value);
}

export function formatDateTime(date: Date | string): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return "-";
  return dateTimeFormatter.format(value);
}

/** Formats a plain `YYYY-MM-DD` value without timezone drift. */
export function formatIsoDate(isoDate: string): string {
  return formatDate(`${isoDate}T00:00:00Z`);
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 4)}${"•".repeat(Math.max(3, phone.length - 7))}${phone.slice(-3)}`;
}

export function whatsappLink(phone: string, message: string): string {
  const target = phone.replace(/\D/g, "");
  const query = `?text=${encodeURIComponent(message)}`;
  return target ? `https://wa.me/${target}${query}` : `https://wa.me/${query}`;
}

export interface StatusMeta {
  label: string;
  badge: string;
  select: string;
  dot: string;
}

export const STATUS_META: Record<OrderStatus, StatusMeta> = {
  pending: {
    label: "Pending",
    badge: "bg-amber-50 text-amber-700 ring-amber-200",
    select: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmed",
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
    select: "bg-sky-50 text-sky-800 ring-sky-200",
    dot: "bg-sky-500",
  },
  in_production: {
    label: "In Production",
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-200",
    select: "bg-indigo-50 text-indigo-800 ring-indigo-200",
    dot: "bg-indigo-500",
  },
  completed: {
    label: "Completed",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    select: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
    select: "bg-rose-50 text-rose-800 ring-rose-200",
    dot: "bg-rose-500",
  },
};

export function statusLabel(status: OrderStatus): string {
  return STATUS_META[status]?.label ?? status;
}

/** WhatsApp message shown when the admin chats with a customer. */
export function customerWhatsappMessage(order: Order, storeName: string): string {
  const lines = [
    `Halo ${order.customerName}, terima kasih sudah melakukan pre-order di ${storeName}.`,
    "",
    `Kode pesanan: ${order.orderCode}`,
    `Item: ${order.itemName} x ${order.quantity}`,
    `Total: ${formatIDR(order.totalPrice)}`,
    "",
    "Ada yang bisa kami bantu terkait pesanan ini?",
  ];
  return lines.join("\n");
}

/** WhatsApp message shown on the public success page (customer -> store). */
export function storeWhatsappMessage(order: Order, storeName: string): string {
  const lines = [
    `Halo ${storeName}, saya ingin konfirmasi pre-order saya.`,
    "",
    `Kode pesanan: ${order.orderCode}`,
    `Nama: ${order.customerName}`,
    `Item: ${order.itemName} x ${order.quantity}`,
    `Total: ${formatIDR(order.totalPrice)}`,
  ];
  if (order.notes) lines.push(`Catatan: ${order.notes}`);
  lines.push("", "Mohon dikonfirmasi ya. Terima kasih!");
  return lines.join("\n");
}
