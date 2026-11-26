import { e, jsonForScript } from "../lib/html";
import { formatIsoDate } from "../lib/format";
import type { StoreSettings } from "../lib/settings";
import { publicFooter, publicHeader, quotaBar, svgIcon, whatsappIcon } from "./components";
import { renderForm, type HomeFormData, type HomeFormValues } from "./home-form";
import { renderHero } from "./home-hero";
import { layout } from "./layout";

export interface HomePageData {
  settings: StoreSettings;
  used: number;
  remaining: number;
  csrfToken: string;
  values: HomeFormValues;
  errors?: Record<string, string>;
  formError?: string;
}

const STEP_ITEMS = [
  {
    title: "Isi formulir",
    description: "Lengkapi nama, nomor WhatsApp, dan pilih item yang kamu mau.",
  },
  {
    title: "Simpan kode pesanan",
    description: "Setelah terkirim, kamu akan menerima kode unik berformat PO-XXXX.",
  },
  {
    title: "Konfirmasi via WhatsApp",
    description: "Klik tombol konfirmasi di halaman sukses. Admin akan membalas untuk pembayaran.",
  },
];

export function renderHome(data: HomePageData): string {
  const { settings, used, remaining, csrfToken } = data;
  const quotaFull = remaining <= 0;
  const closed = !settings.ordersOpen || quotaFull;

  const formData: HomeFormData = {
    settings,
    remaining,
    closed,
    quotaFull,
    values: data.values,
    errors: data.errors,
    formError: data.formError,
  };

  const steps = STEP_ITEMS.map(
    (step, index) => `<li class="flex gap-3">
      <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-extrabold text-indigo-600">${index + 1}</span>
      <div>
        <p class="text-sm font-bold text-slate-900">${e(step.title)}</p>
        <p class="mt-0.5 text-xs leading-relaxed text-slate-500">${e(step.description)}</p>
      </div>
    </li>`,
  ).join("");

  const contactCard = settings.whatsappNumber
    ? `<a href="https://wa.me/${e(settings.whatsappNumber)}" target="_blank" rel="noopener noreferrer"
        class="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-400">
        ${whatsappIcon("h-4 w-4")} Chat admin
      </a>`
    : `<p class="mt-2 text-xs text-slate-500">Nomor WhatsApp toko belum diatur. Hubungi admin melalui kontak yang biasa kamu gunakan.</p>`;

  const body = `${publicHeader(settings.storeName)}
${renderHero({ settings, used, remaining, closed, quotaFull })}
<main class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
  <div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
    <section id="order-form" class="scroll-mt-24 overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-slate-200">
      <div class="border-b border-slate-100 px-6 py-6 sm:px-8">
        <div class="flex items-center gap-3">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">${svgIcon("sparkles", "h-5 w-5")}</span>
          <div>
            <h2 class="text-lg font-extrabold tracking-tight text-slate-900">Formulir pre-order</h2>
            <p class="text-sm text-slate-500">Isi data di bawah, pesanan langsung tercatat di batch ini.</p>
          </div>
        </div>
      </div>
      <div class="px-6 py-6 sm:px-8">
        <script type="application/json" id="preorder-config">${jsonForScript({
          items: settings.items,
          remaining,
          maxPerOrder: 50,
          closed,
        })}</script>
        ${renderForm(formData)}
      </div>
    </section>

    <aside class="space-y-5">
      <div class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-sm font-bold text-slate-900">Sisa kuota batch</h3>
          <span class="text-xs font-bold text-slate-500">${used} / ${settings.quota}</span>
        </div>
        <div class="mt-3">${quotaBar(used, settings.quota)}</div>
        <p class="mt-3 text-sm text-slate-600"><span class="text-lg font-extrabold text-slate-900">${remaining}</span> pcs masih tersedia</p>
        <dl class="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
          <div class="flex items-center justify-between gap-3">
            <dt class="text-slate-500">Target kirim</dt>
            <dd class="font-semibold text-slate-800">${e(formatIsoDate(settings.targetDate))}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-slate-500">Status batch</dt>
            <dd class="font-semibold ${closed ? "text-rose-600" : "text-emerald-600"}">${closed ? "Ditutup" : "Dibuka"}</dd>
          </div>
        </dl>
      </div>

      <div class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
        <h3 class="text-sm font-bold text-slate-900">Cara pre-order</h3>
        <ol class="mt-4 space-y-4">${steps}</ol>
      </div>

      <div class="rounded-2xl bg-slate-900 p-5 text-white shadow-card">
        <h3 class="text-sm font-bold">Butuh bantuan?</h3>
        <p class="mt-1.5 text-xs leading-relaxed text-slate-300">Tanya ukuran, stok, atau status pesanan langsung ke admin.</p>
        ${contactCard}
      </div>
    </aside>
  </div>
</main>
${publicFooter(settings.storeName)}`;

  return layout({
    title: `${settings.batchName} · ${settings.storeName}`,
    body,
    csrfToken,
  });
}
