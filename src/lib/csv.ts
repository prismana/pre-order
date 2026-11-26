import type { Order } from "../db/schema";
import { formatIDR, statusLabel } from "./format";

function cell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  // Prevent spreadsheet formula injection.
  const guarded = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\r\n]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

const HEADERS = [
  "Order ID",
  "Customer Name",
  "Phone Number",
  "Email",
  "Item",
  "Quantity",
  "Unit Price",
  "Total Price",
  "Status",
  "Notes",
  "Created At",
  "Updated At",
];

export function ordersToCsv(orders: Order[]): string {
  const lines = [HEADERS.map(cell).join(",")];

  for (const order of orders) {
    lines.push(
      [
        order.orderCode,
        order.customerName,
        order.phoneNumber,
        order.email ?? "",
        order.itemName,
        order.quantity,
        order.unitPrice,
        order.totalPrice,
        statusLabel(order.status),
        order.notes ?? "",
        order.createdAt.toISOString(),
        order.updatedAt.toISOString(),
      ]
        .map(cell)
        .join(","),
    );
  }

  return `${lines.join("\r\n")}\r\n`;
}

export function csvTotal(orders: Order[]): string {
  const total = orders
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + order.totalPrice, 0);
  return formatIDR(total);
}
