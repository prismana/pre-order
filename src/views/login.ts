import { e } from "../lib/html";
import { alertBox, svgIcon } from "./components";
import { layout } from "./layout";

export interface LoginViewData {
  csrfToken: string;
  error?: string;
  username?: string;
  next?: string;
  storeName: string;
}

export function renderLogin(data: LoginViewData): string {
  const body = `<main class="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-12">
  <div class="pointer-events-none absolute inset-0" aria-hidden="true">
    <div class="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl"></div>
    <div class="absolute -bottom-32 right-0 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl"></div>
  </div>

  <div class="relative w-full max-w-md">
    <div class="mb-6 flex items-center justify-center gap-2.5 text-white">
      <span class="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500 shadow-lg shadow-indigo-500/30">${svgIcon("sparkles", "h-5 w-5")}</span>
      <div class="leading-tight">
        <p class="text-base font-bold">${e(data.storeName)}</p>
        <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">Admin Panel</p>
      </div>
    </div>

    <div class="rounded-3xl bg-white p-7 shadow-2xl shadow-black/30 sm:p-9">
      <div class="mb-6">
        <h1 class="text-xl font-extrabold tracking-tight text-slate-900">Masuk ke dashboard</h1>
        <p class="mt-1 text-sm text-slate-500">Kelola pesanan pre-order, status, dan kuota batch.</p>
      </div>

      ${data.error ? `<div class="mb-5">${alertBox("error", data.error)}</div>` : ""}

      <form method="post" action="/admin/login" class="space-y-4">
        <input type="hidden" name="_csrf" value="${e(data.csrfToken)}" />
        ${data.next ? `<input type="hidden" name="next" value="${e(data.next)}" />` : ""}
        <div>
          <label for="username" class="mb-1.5 block text-sm font-semibold text-slate-700">Username</label>
          <input id="username" name="username" type="text" required autofocus autocomplete="username" maxlength="60"
            value="${e(data.username ?? "")}" placeholder="admin"
            class="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10" />
        </div>
        <div>
          <label for="password" class="mb-1.5 block text-sm font-semibold text-slate-700">Password</label>
          <input id="password" name="password" type="password" required autocomplete="current-password" maxlength="200"
            placeholder="••••••••"
            class="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10" />
        </div>
        <button type="submit" class="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/30">
          ${svgIcon("shield", "h-4 w-4")} Masuk
        </button>
      </form>

      <div class="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400">
        ${svgIcon("clock", "h-3.5 w-3.5")} Sesi berakhir otomatis setelah 8 jam
      </div>
    </div>

    <p class="mt-6 text-center text-xs text-slate-500">
      <a href="/" class="font-semibold text-slate-300 transition hover:text-white">← Kembali ke halaman pre-order</a>
    </p>
  </div>
</main>`;

  return layout({
    title: `Login Admin · ${data.storeName}`,
    body,
    csrfToken: data.csrfToken,
    bodyClass: "bg-slate-950",
  });
}
