import { e } from "../lib/html";
import { formatIDR, formatIsoDate } from "../lib/format";
import type { StoreSettings } from "../lib/settings";
import { quotaBar, svgIcon } from "./components";

export function renderHero(options: {
  settings: StoreSettings;
  used: number;
  remaining: number;
  closed: boolean;
  quotaFull: boolean;
}): string {
  const { settings, used, remaining, closed, quotaFull } = options;
  const percent = settings.quota > 0 ? Math.min(100, Math.round((used / settings.quota) * 100)) : 0;

  const badge = closed
    ? `<span class="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/90"><span class="h-2 w-2 rounded-full bg-rose-400"></span>${quotaFull ? "Kuota penuh" : "Pre-order ditutup"}</span>`
    : `<span class="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200"><span class="h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>Pre-order dibuka</span>`;

  const cta = closed
    ? `<span class="inline-flex cursor-not-allowed items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-bold text-slate-400">${svgIcon("clock", "h-4 w-4")}Pre-order ditutup</span>`
    : `<a href="#order-form" class="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-lg shadow-black/20 transition hover:bg-slate-100">Pre-order sekarang ${svgIcon("arrowRight", "h-4 w-4")}</a>`;

  const itemsList = settings.items
    .map(
      (item) => `<li class="flex items-baseline justify-between gap-4 border-b border-white/10 py-2.5 last:border-0">
        <span class="text-sm text-slate-200">${e(item.name)}</span>
        <span class="shrink-0 text-sm font-semibold text-white">${e(formatIDR(item.price))}</span>
      </li>`,
    )
    .join("");

  return `<section class="relative overflow-hidden bg-slate-950 text-white">
  <div class="pointer-events-none absolute inset-0" aria-hidden="true">
    <div class="absolute -left-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-indigo-600/40 blur-3xl"></div>
    <div class="absolute -right-20 top-0 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl"></div>
  </div>
  <div class="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
    <div class="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
      <div>
        ${badge}
        <h1 class="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">${e(settings.batchName)}</h1>
        <p class="mt-4 max-w-xl text-base leading-relaxed text-slate-300">${e(settings.batchDescription)}</p>

        <div class="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-slate-100">${svgIcon("calendar", "h-4 w-4")}Target kirim ${e(formatIsoDate(settings.targetDate))}</span>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-slate-100">${svgIcon("box", "h-4 w-4")}${settings.items.length} pilihan item</span>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-slate-100">${svgIcon("users", "h-4 w-4")}${remaining} pcs tersisa</span>
        </div>

        <div class="mt-8 max-w-md">
          <div class="mb-2 flex items-baseline justify-between text-sm">
            <span class="font-semibold text-slate-200">Kuota batch terisi</span>
            <span class="font-bold text-white">${used} / ${settings.quota} <span class="font-medium text-slate-400">(${percent}%)</span></span>
          </div>
          ${quotaBar(used, settings.quota, "dark")}
        </div>

        <div class="mt-8 flex flex-wrap gap-3">
          ${cta}
          <a href="#detail-item" class="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">Lihat daftar item</a>
        </div>
      </div>
      <div id="detail-item" class="scroll-mt-24 rounded-3xl border border-white/10 bg-white/[0.05] p-6 backdrop-blur">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold uppercase tracking-[0.16em] text-slate-300">Daftar item</h2>
          <span class="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white">Batch aktif</span>
        </div>
        <ul class="mt-3">${itemsList}</ul>
        <p class="mt-4 text-xs leading-relaxed text-slate-400">Harga per pcs, sudah termasuk kemasan. Pembayaran dikonfirmasi admin via WhatsApp setelah pesanan masuk.</p>
      </div>
    </div>
  </div>
</section>`;
}
