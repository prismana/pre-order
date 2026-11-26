import type { Order, OrderStatus } from "../db/schema";
import { ORDER_STATUSES } from "../db/schema";
import type { OrderPage, OrderStats } from "../lib/orders";
import type { StoreSettings } from "../lib/settings";
import type { AuthUser } from "../lib/types";
import {
  customerWhatsappMessage,
  formatDateTime,
  formatIDR,
  formatIsoDate,
  STATUS_META,
  statusLabel,
  whatsappLink,
} from "../lib/format";
import { e } from "../lib/html";
import {
  adminHeader,
  alertBox,
  quotaBar,
  statusBadge,
  svgIcon,
  whatsappIcon,
} from "./components";
import { layout } from "./layout";

export interface DashboardFilters {
  q: string;
  status: OrderStatus | "";
  page: number;
  pageSize: number;
}

export interface DashboardData {
  user: AuthUser;
  csrfToken: string;
  settings: StoreSettings;
  stats: OrderStats;
  page: OrderPage;
  filters: DashboardFilters;
  used: number;
  remaining: number;
  notice?: { kind: "success" | "error" | "info"; message: string };
}

function dashboardQuery(filters: DashboardFilters, overrides: Record<string, string | number | undefined> = {}): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.page > 1) params.set("page", String(filters.page));
  if (filters.pageSize !== 10) params.set("pageSize", String(filters.pageSize));

  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined || value === "") params.delete(key);
    else params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `?${query}` : "";
}

function metricCard(options: {
  label: string;
  value: string;
  hint: string;
  icon: string;
  tone: string;
  iconTone: string;
}): string {
  return `<div class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
    <div class="flex items-start justify-between gap-3">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">${e(options.label)}</p>
        <p class="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">${e(options.value)}</p>
      </div>
      <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl ${options.iconTone}">${svgIcon(options.icon, "h-5 w-5")}</span>
    </div>
    <p class="mt-3 text-xs font-medium ${options.tone}">${e(options.hint)}</p>
  </div>`;
}

export function renderOrderRow(
  order: Order,
  options: { csrfToken: string; storeName: string; redirectTo?: string },
): string {
  const meta = STATUS_META[order.status];
  const waHref = whatsappLink(
    order.phoneNumber,
    customerWhatsappMessage(order, options.storeName),
  );

  const statusOptions = ORDER_STATUSES.map(
    (status) =>
      `<option value="${status}"${status === order.status ? " selected" : ""}>${e(statusLabel(status))}</option>`,
  ).join("");

  const redirectInput = options.redirectTo
    ? `<input type="hidden" name="redirect_to" value="${e(options.redirectTo)}" />`
    : "";

  return `<tr id="order-${order.id}" class="border-b border-slate-100 align-top transition hover:bg-slate-50/70">
  <td class="px-4 py-4">
    <span class="block font-mono text-sm font-extrabold text-slate-900">${e(order.orderCode)}</span>
    <span class="mt-0.5 block text-[11px] font-medium text-slate-400">#${order.id}</span>
  </td>
  <td class="px-4 py-4">
    <span class="block text-sm font-bold text-slate-900">${e(order.customerName)}</span>
    ${order.email ? `<span class="mt-0.5 block max-w-[190px] truncate text-xs text-slate-500">${e(order.email)}</span>` : ""}
    ${order.notes ? `<span class="mt-1 block max-w-[220px] truncate text-[11px] italic text-slate-400" title="${e(order.notes)}">“${e(order.notes)}”</span>` : ""}
  </td>
  <td class="px-4 py-4">
    <a href="https://wa.me/${e(order.phoneNumber)}" target="_blank" rel="noopener noreferrer"
      class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 transition hover:text-emerald-600">
      ${whatsappIcon("h-3.5 w-3.5 text-emerald-500")}${e(order.phoneNumber)}
    </a>
  </td>
  <td class="px-4 py-4">
    <span class="block max-w-[200px] text-sm font-medium text-slate-800">${e(order.itemName)}</span>
    <span class="mt-1 inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">× ${order.quantity} pcs</span>
  </td>
  <td class="px-4 py-4 text-right">
    <span class="block text-sm font-extrabold text-slate-900">${e(formatIDR(order.totalPrice))}</span>
    <span class="mt-0.5 block text-[11px] text-slate-400">@ ${e(formatIDR(order.unitPrice))}</span>
  </td>
  <td class="px-4 py-4">${statusBadge(order.status)}</td>
  <td class="px-4 py-4">
    <span class="block text-sm font-medium text-slate-700">${e(formatDateTime(order.createdAt))}</span>
    <span class="mt-0.5 block text-[11px] text-slate-400">Diperbarui ${e(formatDateTime(order.updatedAt))}</span>
  </td>
  <td class="px-4 py-4">
    <div class="flex flex-col items-end gap-2">
      <a href="${e(waHref)}" target="_blank" rel="noopener noreferrer"
        class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-emerald-400">
        ${whatsappIcon("h-3.5 w-3.5")} Chat via WA
      </a>
      <form method="post" action="/admin/orders/${order.id}/status"
        hx-post="/admin/orders/${order.id}/status" hx-target="closest tr" hx-swap="outerHTML"
        hx-disabled-elt="find select" class="relative">
        <input type="hidden" name="_csrf" value="${e(options.csrfToken)}" />
        ${redirectInput}
        <select name="status" aria-label="Ubah status ${e(order.orderCode)}"
          onchange="this.form.requestSubmit()"
          class="cursor-pointer appearance-none rounded-lg border-0 py-1.5 pl-2.5 pr-7 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset transition focus:outline-none focus:ring-2 ${meta.select}">
          ${statusOptions}
        </select>
        <span class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-current opacity-60" aria-hidden="true">
          ${svgIcon("chevronDown", "h-3 w-3")}
        </span>
        <noscript><button type="submit" class="mt-1 w-full rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-bold text-white">Simpan</button></noscript>
      </form>
    </div>
  </td>
</tr>`;
}

export function renderFlash(notice?: DashboardData["notice"]): string {
  if (!notice) return `<div id="flash"></div>`;
  return `<div id="flash">${alertBox(notice.kind, notice.message)}</div>`;
}

/** Out-of-band flash used by HTMX partial responses. */
export function renderFlashOob(notice: DashboardData["notice"]): string {
  return `<div id="flash" hx-swap-oob="true">${notice ? alertBox(notice.kind, notice.message) : ""}</div>`;
}

export function renderDashboard(data: DashboardData): string {
  const { stats, page, filters, settings, used, remaining } = data;
  const base = dashboardQuery(filters);
  const exportHref = `/admin/orders/export.csv${base}`;

  const start = page.total === 0 ? 0 : (page.page - 1) * page.pageSize + 1;
  const end = Math.min(page.total, page.page * page.pageSize);
  const prevHref = `/admin/dashboard${dashboardQuery(filters, { page: Math.max(1, page.page - 1) })}`;
  const nextHref = `/admin/dashboard${dashboardQuery(filters, { page: Math.min(page.pages, page.page + 1) })}`;

  const statusFilterOptions = [
    `<option value="">Semua status</option>`,
    ...ORDER_STATUSES.map(
      (status) =>
        `<option value="${status}"${filters.status === status ? " selected" : ""}>${e(statusLabel(status))}</option>`,
    ),
  ].join("");

  const pageSizeOptions = [10, 25, 50]
    .map(
      (size) =>
        `<option value="${size}"${filters.pageSize === size ? " selected" : ""}>${size} / halaman</option>`,
    )
    .join("");

  const rows =
    page.rows.length > 0
      ? page.rows
          .map((order) =>
            renderOrderRow(order, {
              csrfToken: data.csrfToken,
              storeName: settings.storeName,
              redirectTo: `/admin/dashboard${base}`,
            }),
          )
          .join("")
      : `<tr>
          <td colspan="8" class="px-6 py-16 text-center">
            <span class="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400">${svgIcon("box", "h-6 w-6")}</span>
            <p class="mt-3 text-sm font-bold text-slate-900">Belum ada pesanan yang cocok</p>
            <p class="mt-1 text-xs text-slate-500">Coba ubah kata kunci pencarian atau filter status.</p>
            <a href="/admin/dashboard" class="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-500">Reset filter ${svgIcon("arrowRight", "h-3.5 w-3.5")}</a>
          </td>
        </tr>`;

  const metrics = [
    metricCard({
      label: "Total Orders",
      value: String(stats.totalOrders),
      hint: `${stats.cancelled} dibatalkan`,
      icon: "users",
      tone: "text-slate-500",
      iconTone: "bg-slate-100 text-slate-600",
    }),
    metricCard({
      label: "Total Items Ordered",
      value: `${stats.totalItems}`,
      hint: "pcs aktif (non-cancelled)",
      icon: "box",
      tone: "text-indigo-600",
      iconTone: "bg-indigo-50 text-indigo-600",
    }),
    metricCard({
      label: "Pending Confirmation",
      value: String(stats.pending),
      hint: "menunggu konfirmasi admin",
      icon: "clock",
      tone: "text-amber-600",
      iconTone: "bg-amber-50 text-amber-600",
    }),
    metricCard({
      label: "Completed",
      value: String(stats.completed),
      hint: "pesanan selesai",
      icon: "check",
      tone: "text-emerald-600",
      iconTone: "bg-emerald-50 text-emerald-600",
    }),
  ].join("");

  const body = `${adminHeader({
    username: data.user.username,
    active: "dashboard",
    csrfToken: data.csrfToken,
    storeName: settings.storeName,
  })}
<main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Dashboard</h1>
      <p class="mt-1 text-sm text-slate-500">Pantau pesanan, ubah status, dan hubungi pelanggan lewat WhatsApp.</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <a href="/admin/dashboard${base}" class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50">
        ${svgIcon("refresh", "h-4 w-4")} Muat ulang
      </a>
      <a href="${e(exportHref)}" class="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-700">
        ${svgIcon("download", "h-4 w-4")} Export CSV
      </a>
    </div>
  </div>

  <div class="mt-5">${renderFlash(data.notice)}</div>

  <section class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">${metrics}</section>

  <section class="mt-4 rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Kuota batch · ${e(settings.batchName)}</p>
        <p class="mt-1 text-sm font-semibold text-slate-800">
          ${used} / ${settings.quota} pcs terisi
          <span class="text-slate-400">·</span>
          <span class="${remaining === 0 ? "text-rose-600" : "text-emerald-600"}">${remaining} pcs tersisa</span>
        </p>
      </div>
      <div class="flex items-center gap-4 text-xs">
        <span class="text-slate-500">Target kirim <strong class="text-slate-800">${e(formatIsoDate(settings.targetDate))}</strong></span>
        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${settings.ordersOpen ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}">
          <span class="h-1.5 w-1.5 rounded-full ${settings.ordersOpen ? "bg-emerald-500" : "bg-rose-500"}"></span>
          ${settings.ordersOpen ? "Pre-order dibuka" : "Pre-order ditutup"}
        </span>
        <a href="/admin/settings" class="font-bold text-indigo-600 hover:text-indigo-500">Atur</a>
      </div>
    </div>
    <div class="mt-3">${quotaBar(used, settings.quota)}</div>
  </section>

  <section class="mt-5 rounded-2xl bg-white shadow-card ring-1 ring-slate-200">
    <div class="border-b border-slate-100 px-4 py-4 sm:px-5">
      <form method="get" action="/admin/dashboard" class="flex flex-wrap items-center gap-2">
        <div class="relative min-w-[220px] flex-1">
          <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">${svgIcon("search", "h-4 w-4")}</span>
          <input type="search" name="q" value="${e(filters.q)}" maxlength="80"
            placeholder="Cari nama, kode pesanan, atau nomor WA..."
            class="block w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-900 shadow-sm transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10" />
        </div>
        <select name="status" aria-label="Filter status"
          class="rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-8 text-sm font-semibold text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10">
          ${statusFilterOptions}
        </select>
        <select name="pageSize" aria-label="Jumlah per halaman"
          class="rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-8 text-sm font-semibold text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10">
          ${pageSizeOptions}
        </select>
        <button type="submit" class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500">
          ${svgIcon("filter", "h-4 w-4")} Terapkan
        </button>
        ${filters.q || filters.status || filters.pageSize !== 10 ? `<a href="/admin/dashboard" class="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-slate-900">Reset</a>` : ""}
      </form>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full min-w-[1040px] text-left">
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
            <th scope="col" class="px-4 py-3">Order ID</th>
            <th scope="col" class="px-4 py-3">Pelanggan</th>
            <th scope="col" class="px-4 py-3">No. WhatsApp</th>
            <th scope="col" class="px-4 py-3">Produk / Qty</th>
            <th scope="col" class="px-4 py-3 text-right">Total</th>
            <th scope="col" class="px-4 py-3">Status</th>
            <th scope="col" class="px-4 py-3">Dibuat</th>
            <th scope="col" class="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody id="orders-body">${rows}</tbody>
      </table>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5">
      <p>Menampilkan <strong class="text-slate-800">${start}–${end}</strong> dari <strong class="text-slate-800">${page.total}</strong> pesanan</p>
      <div class="flex items-center gap-2">
        ${page.page > 1
          ? `<a href="${e(prevHref)}" class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">${svgIcon("chevronLeft", "h-3.5 w-3.5")} Sebelumnya</a>`
          : `<span class="inline-flex items-center gap-1 rounded-lg border border-slate-100 px-3 py-1.5 font-bold text-slate-300">${svgIcon("chevronLeft", "h-3.5 w-3.5")} Sebelumnya</span>`}
        <span class="px-1 font-bold text-slate-700">${page.page} / ${page.pages}</span>
        ${page.page < page.pages
          ? `<a href="${e(nextHref)}" class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Berikutnya ${svgIcon("chevronRight", "h-3.5 w-3.5")}</a>`
          : `<span class="inline-flex items-center gap-1 rounded-lg border border-slate-100 px-3 py-1.5 font-bold text-slate-300">Berikutnya ${svgIcon("chevronRight", "h-3.5 w-3.5")}</span>`}
      </div>
    </div>
  </section>

  <p class="mt-4 text-center text-[11px] text-slate-400">Total nilai pesanan aktif (non-cancelled): <strong class="text-slate-600">${e(formatIDR(stats.revenue))}</strong></p>
</main>`;

  return layout({
    title: `Dashboard · ${settings.storeName}`,
    body,
    csrfToken: data.csrfToken,
  });
}
