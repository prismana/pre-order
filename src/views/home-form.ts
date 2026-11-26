import { e } from "../lib/html";
import { formatIDR } from "../lib/format";
import type { StoreSettings } from "../lib/settings";
import { alertBox, svgIcon } from "./components";

export interface HomeFormValues {
  customerName: string;
  phoneNumber: string;
  email: string;
  itemId: string;
  quantity: string;
  notes: string;
}

export interface HomeFormData {
  settings: StoreSettings;
  remaining: number;
  closed: boolean;
  quotaFull: boolean;
  values: HomeFormValues;
  errors?: Record<string, string>;
  formError?: string;
}

const LABEL = "mb-1.5 block text-sm font-semibold text-slate-700";
const INPUT =
  "block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-100 disabled:text-slate-400";
const INPUT_BAD = "border-rose-300 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10";

function errorFor(errors: Record<string, string>, name: string): string {
  const message = errors[name];
  if (!message) return "";
  return `<p class="mt-1.5 flex items-center gap-1 text-xs font-semibold text-rose-600">${svgIcon("alert", "h-3.5 w-3.5")}${e(message)}</p>`;
}

function inputFor(errors: Record<string, string>, name: string): string {
  return errors[name] ? `${INPUT} ${INPUT_BAD}` : INPUT;
}

export function renderForm(data: HomeFormData): string {
  const { settings, closed, quotaFull, values } = data;
  const errors = data.errors ?? {};
  const disabled = closed ? "disabled" : "";

  const closedNotice = quotaFull
    ? "Kuota batch ini sudah penuh. Hubungi admin untuk masuk daftar tunggu batch berikutnya."
    : "Pre-order batch ini sedang ditutup. Silakan cek kembali nanti.";

  // A server-side submission error is more actionable than the generic
  // "closed" banner, so it takes priority when both apply.
  const notice = data.formError
    ? alertBox("error", data.formError)
    : closed
      ? alertBox("info", closedNotice)
      : "";
  const options = settings.items
    .map(
      (item) =>
        `<option value="${e(item.id)}"${item.id === values.itemId ? " selected" : ""}>${e(item.name)} — ${e(formatIDR(item.price))}</option>`,
    )
    .join("");

  return `<form method="post" action="/orders" x-data="preOrderForm" autocomplete="on"
    data-item-id="${e(values.itemId)}" data-quantity="${e(values.quantity)}" class="space-y-5">
  ${notice ? `<div>${notice}</div>` : ""}

  <div>
    <label for="customer_name" class="${LABEL}">Nama lengkap <span class="text-rose-500">*</span></label>
    <input id="customer_name" name="customer_name" type="text" required maxlength="80" autocomplete="name"
      value="${e(values.customerName)}" placeholder="Contoh: Sarah Wijaya" ${disabled}
      class="${inputFor(errors, "customer_name")}" />
    ${errorFor(errors, "customer_name")}
  </div>

  <div class="grid gap-5 sm:grid-cols-2">
    <div>
      <label for="phone_number" class="${LABEL}">Nomor WhatsApp <span class="text-rose-500">*</span></label>
      <input id="phone_number" name="phone_number" type="tel" required maxlength="24" autocomplete="tel" inputmode="tel"
        value="${e(values.phoneNumber)}" placeholder="0812 3456 7890" ${disabled}
        class="${inputFor(errors, "phone_number")}" />
      ${errorFor(errors, "phone_number")}
      <p class="mt-1.5 text-xs text-slate-500">Dipakai untuk konfirmasi pesanan via WhatsApp.</p>
    </div>
    <div>
      <label for="email" class="${LABEL}">Email <span class="font-normal text-slate-400">(opsional)</span></label>
      <input id="email" name="email" type="email" maxlength="160" autocomplete="email"
        value="${e(values.email)}" placeholder="nama@email.com" ${disabled}
        class="${inputFor(errors, "email")}" />
      ${errorFor(errors, "email")}
    </div>
  </div>
  <div class="grid gap-5 sm:grid-cols-[1fr_auto]">
    <div>
      <label for="item_id" class="${LABEL}">Pilih item <span class="text-rose-500">*</span></label>
      <select id="item_id" name="item_id" required x-model="itemId" ${disabled}
        class="${inputFor(errors, "item_id")}">
        <option value="" disabled${values.itemId ? "" : " selected"}>Pilih item pre-order...</option>
        ${options}
      </select>
      ${errorFor(errors, "item_id")}
    </div>
    <div>
      <label for="quantity" class="${LABEL}">Jumlah <span class="text-rose-500">*</span></label>
      <div class="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/10">
        <button type="button" @click="dec()" aria-label="Kurangi jumlah" ${disabled}
          class="grid h-11 w-11 shrink-0 place-items-center text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40">${svgIcon("minus", "h-4 w-4")}</button>
        <input id="quantity" name="quantity" type="number" min="1" max="50" step="1" required
          x-model.number="quantity" :max="Math.max(1, Math.min(50, remaining))" ${disabled}
          class="w-16 border-0 bg-transparent p-0 text-center text-sm font-bold text-slate-900 focus:outline-none focus:ring-0 disabled:text-slate-400" />
        <button type="button" @click="inc()" aria-label="Tambah jumlah" ${disabled}
          class="grid h-11 w-11 shrink-0 place-items-center text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40">${svgIcon("plus", "h-4 w-4")}</button>
      </div>
      ${errorFor(errors, "quantity")}
    </div>
  </div>

  <div>
    <label for="notes" class="${LABEL}">Catatan khusus <span class="font-normal text-slate-400">(opsional)</span></label>
    <textarea id="notes" name="notes" rows="3" maxlength="500" ${disabled}
      placeholder="Ukuran, warna, atau request khusus lainnya..."
      class="${inputFor(errors, "notes")} resize-y">${e(values.notes)}</textarea>
    ${errorFor(errors, "notes")}
  </div>

  <div class="hidden" aria-hidden="true">
    <label for="_gotcha">Jangan diisi</label>
    <input id="_gotcha" name="_gotcha" type="text" tabindex="-1" autocomplete="off" />
  </div>

  <div class="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
    <dl class="space-y-2 text-sm">
      <div class="flex items-baseline justify-between gap-4">
        <dt class="text-slate-500">Item</dt>
        <dd class="font-semibold text-slate-900" x-text="selected ? selected.name : 'Belum dipilih'">Belum dipilih</dd>
      </div>
      <div class="flex items-baseline justify-between gap-4">
        <dt class="text-slate-500">Harga satuan</dt>
        <dd class="font-semibold text-slate-900" x-text="selected ? formatIDR(selected.price) : '-'">-</dd>
      </div>
      <div class="flex items-baseline justify-between gap-4">
        <dt class="text-slate-500">Sisa kuota batch</dt>
        <dd class="font-semibold text-slate-900"><span x-text="remaining">${data.remaining}</span> pcs</dd>
      </div>
    </dl>
    <div class="mt-3 flex items-baseline justify-between gap-4 border-t border-slate-200 pt-3">
      <span class="text-sm font-semibold text-slate-600">Total</span>
      <span class="text-xl font-extrabold tracking-tight text-indigo-600" x-text="formatIDR(total)">${e(formatIDR(0))}</span>
    </div>
    <p x-show="overQuota" x-cloak class="mt-2 text-xs font-semibold text-rose-600">Jumlah melebihi sisa kuota. Maksimal <span x-text="remaining"></span> pcs.</p>
  </div>

  <button type="submit" ${closed ? "disabled" : ':disabled="invalid"'}
    class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/30 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
    ${svgIcon("sparkles", "h-4 w-4")}
    <span x-text="closed ? 'Pre-order ditutup' : (invalid ? 'Lengkapi data dulu' : 'Kirim Pre-Order')">${closed ? "Pre-order ditutup" : "Kirim Pre-Order"}</span>
  </button>
  <p class="text-center text-xs text-slate-500">Dengan mengirim pesanan, kamu menyetujui untuk dihubungi admin via WhatsApp.</p>
</form>`;
}
