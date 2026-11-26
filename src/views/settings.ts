import type { StoreSettings } from "../lib/settings";
import type { AuthUser } from "../lib/types";
import { formatIDR, formatIsoDate } from "../lib/format";
import { e } from "../lib/html";
import { adminHeader, alertBox, quotaBar, svgIcon } from "./components";
import { layout } from "./layout";

export interface SettingsFormValues {
  storeName: string;
  batchName: string;
  batchDescription: string;
  targetDate: string;
  quota: string;
  whatsappNumber: string;
  ordersOpen: boolean;
  itemsJson: string;
}

export interface SettingsPageData {
  user: AuthUser;
  csrfToken: string;
  settings: StoreSettings;
  used: number;
  remaining: number;
  values: SettingsFormValues;
  errors?: Record<string, string>;
  saved?: boolean;
}

const LABEL = "mb-1.5 block text-sm font-semibold text-slate-700";
const INPUT =
  "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10";
const INPUT_BAD = "border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10";

function fieldClass(errors: Record<string, string>, name: string): string {
  return errors[name] ? `${INPUT} ${INPUT_BAD}` : INPUT;
}

function fieldError(errors: Record<string, string>, name: string): string {
  const message = errors[name];
  if (!message) return "";
  return `<p class="mt-1.5 flex items-center gap-1 text-xs font-semibold text-rose-600">${svgIcon("alert", "h-3.5 w-3.5")}${e(message)}</p>`;
}

export function renderSettings(data: SettingsPageData): string {
  const { settings, values, used, remaining } = data;
  const errors = data.errors ?? {};

  const itemRows = settings.items
    .map(
      (item) => `<li class="flex items-baseline justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
        <span class="min-w-0">
          <span class="block truncate text-xs font-semibold text-slate-800">${e(item.name)}</span>
          <span class="block font-mono text-[10px] text-slate-400">${e(item.id)}</span>
        </span>
        <span class="shrink-0 text-xs font-bold text-slate-700">${e(formatIDR(item.price))}</span>
      </li>`,
    )
    .join("");

  const body = `${adminHeader({
    username: data.user.username,
    active: "settings",
    csrfToken: data.csrfToken,
    storeName: settings.storeName,
  })}
<main class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-2xl font-extrabold tracking-tight text-slate-900">Pengaturan</h1>
      <p class="mt-1 text-sm text-slate-500">Atur identitas toko, batch aktif, kuota, katalog item, dan nomor WhatsApp.</p>
    </div>
    <a href="/admin/dashboard" class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50">
      ${svgIcon("arrowLeft", "h-4 w-4")} Kembali ke dashboard
    </a>
  </div>

  <div class="mt-5 space-y-4">
    ${data.saved ? alertBox("success", "Pengaturan berhasil disimpan.") : ""}
    ${errors._form ? alertBox("error", errors._form) : ""}
    ${
      Number(values.quota) > 0 && Number(values.quota) < used
        ? alertBox(
            "error",
            `Kuota baru (${values.quota}) lebih kecil dari jumlah item yang sudah dipesan (${used}). Pre-order akan otomatis ditutup sampai kuota dinaikkan atau pesanan dibatalkan.`,
          )
        : ""
    }
  </div>

  <div class="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
    <form method="post" action="/admin/settings" x-data="settingsForm" class="space-y-6">
      <input type="hidden" name="_csrf" value="${e(data.csrfToken)}" />

      <section class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200 sm:p-6">
        <div class="mb-5 flex items-center gap-2.5">
          <span class="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">${svgIcon("sparkles", "h-4 w-4")}</span>
          <div>
            <h2 class="text-sm font-bold text-slate-900">Identitas toko</h2>
            <p class="text-xs text-slate-500">Tampil di header halaman publik dan pesan WhatsApp.</p>
          </div>
        </div>

        <div class="grid gap-5 sm:grid-cols-2">
          <div>
            <label for="store_name" class="${LABEL}">Nama toko <span class="text-rose-500">*</span></label>
            <input id="store_name" name="store_name" type="text" required maxlength="60" value="${e(values.storeName)}"
              class="${fieldClass(errors, "store_name")}" />
            ${fieldError(errors, "store_name")}
          </div>
          <div>
            <label for="whatsapp_number" class="${LABEL}">Nomor WhatsApp toko</label>
            <input id="whatsapp_number" name="whatsapp_number" type="tel" maxlength="24" inputmode="tel"
              value="${e(values.whatsappNumber)}" placeholder="0812 3456 7890"
              class="${fieldClass(errors, "whatsapp_number")}" />
            ${fieldError(errors, "whatsapp_number")}
            <p class="mt-1.5 text-xs text-slate-500">Tombol "Konfirmasi via WhatsApp" mengarah ke nomor ini.</p>
          </div>
        </div>
      </section>

      <section class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200 sm:p-6">
        <div class="mb-5 flex items-center gap-2.5">
          <span class="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">${svgIcon("calendar", "h-4 w-4")}</span>
          <div>
            <h2 class="text-sm font-bold text-slate-900">Batch pre-order</h2>
            <p class="text-xs text-slate-500">Detail batch yang tampil di hero halaman utama.</p>
          </div>
        </div>

        <div class="space-y-5">
          <div>
            <label for="batch_name" class="${LABEL}">Nama batch <span class="text-rose-500">*</span></label>
            <input id="batch_name" name="batch_name" type="text" required maxlength="80" value="${e(values.batchName)}"
              class="${fieldClass(errors, "batch_name")}" />
            ${fieldError(errors, "batch_name")}
          </div>
          <div>
            <label for="batch_description" class="${LABEL}">Deskripsi batch <span class="text-rose-500">*</span></label>
            <textarea id="batch_description" name="batch_description" rows="3" required maxlength="300"
              class="${fieldClass(errors, "batch_description")} resize-y">${e(values.batchDescription)}</textarea>
            ${fieldError(errors, "batch_description")}
          </div>
          <div class="grid gap-5 sm:grid-cols-3">
            <div>
              <label for="batch_target_date" class="${LABEL}">Target kirim <span class="text-rose-500">*</span></label>
              <input id="batch_target_date" name="batch_target_date" type="date" required value="${e(values.targetDate)}"
                class="${fieldClass(errors, "batch_target_date")}" />
              ${fieldError(errors, "batch_target_date")}
            </div>
            <div>
              <label for="batch_quota" class="${LABEL}">Kuota batch (pcs) <span class="text-rose-500">*</span></label>
              <input id="batch_quota" name="batch_quota" type="number" required min="1" max="100000" step="1"
                value="${e(values.quota)}" class="${fieldClass(errors, "batch_quota")}" />
              ${fieldError(errors, "batch_quota")}
            </div>
            <div>
              <span class="${LABEL}">Status pre-order</span>
              <label class="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm transition hover:border-slate-300">
                <input type="checkbox" name="orders_open" value="true"${values.ordersOpen ? " checked" : ""}
                  class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                <span class="text-sm font-semibold text-slate-700">Buka pre-order</span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <section class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200 sm:p-6">
        <div class="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">${svgIcon("box", "h-4 w-4")}</span>
            <div>
              <h2 class="text-sm font-bold text-slate-900">Katalog item</h2>
              <p class="text-xs text-slate-500">Format JSON: <code class="rounded bg-slate-100 px-1">[{"id":"...","name":"...","price":125000}]</code></p>
            </div>
          </div>
          <span class="rounded-full px-2.5 py-1 text-[11px] font-bold"
            :class="itemsValid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
            x-text="itemsValid ? itemCount + ' item valid' : 'JSON tidak valid'">JSON tidak valid</span>
        </div>

        <label for="items" class="${LABEL}">Daftar item <span class="text-rose-500">*</span></label>
        <textarea id="items" name="items" rows="12" required x-ref="items" @input="itemsText = $event.target.value" spellcheck="false"
          class="${fieldClass(errors, "items")} resize-y font-mono text-xs leading-relaxed">${e(values.itemsJson)}</textarea>
        ${fieldError(errors, "items")}
        <p class="mt-2 text-xs text-slate-500">
          Total nilai katalog: <strong class="text-slate-700" x-text="itemsValid ? formatIDR(itemsTotal) : '-'">-</strong>
        </p>
      </section>

      <div class="flex flex-wrap items-center justify-end gap-3">
        <a href="/admin/dashboard" class="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:text-slate-900">Batal</a>
        <button type="submit" :disabled="!itemsValid"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-300">
          ${svgIcon("save", "h-4 w-4")} Simpan pengaturan
        </button>
      </div>
    </form>

    <aside class="space-y-5">
      <div class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
        <h3 class="text-sm font-bold text-slate-900">Penggunaan kuota</h3>
        <div class="mt-3 flex items-baseline justify-between text-sm">
          <span class="font-semibold text-slate-700">${used} / ${settings.quota} pcs</span>
          <span class="${remaining === 0 ? "font-bold text-rose-600" : "font-bold text-emerald-600"}">${remaining} tersisa</span>
        </div>
        <div class="mt-2">${quotaBar(used, settings.quota)}</div>
        <dl class="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
          <div class="flex justify-between gap-3">
            <dt class="text-slate-500">Target kirim</dt>
            <dd class="font-semibold text-slate-800">${e(formatIsoDate(settings.targetDate))}</dd>
          </div>
          <div class="flex justify-between gap-3">
            <dt class="text-slate-500">Nomor WhatsApp</dt>
            <dd class="font-semibold text-slate-800">${settings.whatsappNumber ? e(settings.whatsappNumber) : "Belum diatur"}</dd>
          </div>
        </dl>
      </div>

      <div class="rounded-2xl bg-white p-5 shadow-card ring-1 ring-slate-200">
        <h3 class="text-sm font-bold text-slate-900">Item aktif</h3>
        <ul class="mt-2">${itemRows || `<li class="py-3 text-xs text-slate-500">Belum ada item.</li>`}</ul>
      </div>

      <div class="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
        <h3 class="flex items-center gap-1.5 text-sm font-bold text-amber-800">${svgIcon("alert", "h-4 w-4")} Catatan</h3>
        <ul class="mt-2 space-y-1.5 text-xs leading-relaxed text-amber-800">
          <li>• Menurunkan kuota di bawah jumlah pesanan aktif akan menutup pre-order otomatis.</li>
          <li>• Mengubah katalog tidak mengubah item pada pesanan lama.</li>
          <li>• Nomor telepon dinormalisasi ke format 62 (Indonesia).</li>
        </ul>
      </div>
    </aside>
  </div>
</main>`;

  return layout({
    title: `Pengaturan · ${settings.storeName}`,
    body,
    csrfToken: data.csrfToken,
  });
}
