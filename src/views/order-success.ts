import type { Order } from "../db/schema";
import { e } from "../lib/html";
import {
  formatDateTime,
  formatIDR,
  maskPhone,
  storeWhatsappMessage,
  whatsappLink,
} from "../lib/format";
import type { StoreSettings } from "../lib/settings";
import { publicFooter, publicHeader, statusBadge, svgIcon, whatsappIcon } from "./components";
import { layout } from "./layout";

export function renderOrderSuccess(order: Order, settings: StoreSettings, csrfToken: string): string {
  const waHref = whatsappLink(settings.whatsappNumber, storeWhatsappMessage(order, settings.storeName));

  const summaryRows = [
    ["Nama pemesan", order.customerName],
    ["WhatsApp", maskPhone(order.phoneNumber)],
    ...(order.email ? [["Email", order.email] as const] : []),
    ["Item", `${order.itemName} × ${order.quantity}`],
    ["Harga satuan", formatIDR(order.unitPrice)],
    ["Dibuat", formatDateTime(order.createdAt)],
  ]
    .map(
      ([label, value]) => `<div class="flex items-baseline justify-between gap-4 py-2.5">
        <dt class="text-sm text-slate-500">${e(label)}</dt>
        <dd class="text-right text-sm font-semibold text-slate-900">${e(value)}</dd>
      </div>`,
    )
    .join("");

  const body = `${publicHeader(settings.storeName)}
<main class="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:py-16">
  <div class="overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-slate-200">
    <div class="border-b border-emerald-100 bg-emerald-50/70 px-6 py-8 text-center sm:px-10">
      <span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
        ${svgIcon("check", "h-7 w-7")}
      </span>
      <h1 class="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">Pesanan kamu sudah masuk!</h1>
      <p class="mt-2 text-sm leading-relaxed text-slate-600">Simpan kode pesanan di bawah ini. Admin akan menghubungi kamu via WhatsApp untuk konfirmasi dan pembayaran.</p>
    </div>

    <div class="px-6 py-6 sm:px-10">
      <div class="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 px-5 py-5 text-center" x-data="{ copied: false }">
        <p class="text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-500">Kode pesanan</p>
        <p class="mt-1 select-all font-mono text-4xl font-extrabold tracking-tight text-indigo-700">${e(order.orderCode)}</p>
        <button type="button"
          @click="navigator.clipboard?.writeText('${e(order.orderCode)}').then(() => { copied = true; setTimeout(() => copied = false, 2000) })"
          class="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-indigo-600 ring-1 ring-indigo-200 transition hover:bg-indigo-50">
          <span x-show="!copied">Salin kode</span>
          <span x-show="copied" x-cloak class="text-emerald-600">Tersalin!</span>
        </button>
      </div>

      <div class="mt-6 flex items-center justify-between gap-3">
        <h2 class="text-sm font-bold uppercase tracking-[0.16em] text-slate-400">Ringkasan</h2>
        ${statusBadge(order.status)}
      </div>

      <dl class="mt-2 divide-y divide-slate-100">${summaryRows}</dl>

      <div class="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-slate-900/90 pt-4">
        <span class="text-base font-bold text-slate-900">Total</span>
        <span class="text-2xl font-extrabold tracking-tight text-indigo-600">${e(formatIDR(order.totalPrice))}</span>
      </div>

      ${
        order.notes
          ? `<div class="mt-5 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70">
              <p class="text-[11px] font-bold uppercase tracking-wider text-slate-400">Catatan</p>
              <p class="mt-1 whitespace-pre-line text-sm text-slate-700">${e(order.notes)}</p>
            </div>`
          : ""
      }

      <a href="${e(waHref)}" target="_blank" rel="noopener noreferrer"
        class="mt-7 inline-flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 focus:outline-none focus:ring-4 focus:ring-emerald-500/30">
        ${whatsappIcon("h-5 w-5")} Konfirmasi via WhatsApp
      </a>
      <p class="mt-2 text-center text-xs text-slate-500">Pesan WhatsApp sudah terisi otomatis dengan detail pesananmu.</p>

      <div class="mt-6 flex flex-col gap-2 sm:flex-row">
        <a href="/" class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
          ${svgIcon("arrowLeft", "h-4 w-4")} Kembali ke halaman utama
        </a>
        <a href="/#order-form" class="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">
          Buat pesanan lain ${svgIcon("arrowRight", "h-4 w-4")}
        </a>
      </div>
    </div>
  </div>
</main>
${publicFooter(settings.storeName)}`;

  return layout({
    title: `Pesanan ${order.orderCode} · ${settings.storeName}`,
    body,
    csrfToken,
  });
}
