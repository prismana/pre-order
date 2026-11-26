import { e } from "../lib/html";
import { layout } from "./layout";
import { svgIcon } from "./components";

export interface ErrorPageOptions {
  status: number;
  title: string;
  message: string;
  csrfToken?: string;
}

export function renderErrorPage(options: ErrorPageOptions): string {
  const accent =
    options.status >= 500
      ? "bg-rose-50 text-rose-600"
      : options.status === 403
        ? "bg-amber-50 text-amber-600"
        : "bg-indigo-50 text-indigo-600";

  const body = `<main class="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
    <span class="grid h-16 w-16 place-items-center rounded-2xl ${accent}">${svgIcon("alert", "h-7 w-7")}</span>
    <p class="mt-6 text-5xl font-extrabold tracking-tight text-slate-900">${options.status}</p>
    <h1 class="mt-2 text-xl font-bold text-slate-800">${e(options.title)}</h1>
    <p class="mt-2 max-w-md text-sm leading-relaxed text-slate-500">${e(options.message)}</p>
    <div class="mt-8 flex flex-wrap justify-center gap-3">
      <a href="/" class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-500">Kembali ke halaman pre-order</a>
      <a href="/admin/login" class="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50">Login admin</a>
    </div>
  </main>`;

  return layout({ title: `${options.status} · ${options.title}`, body, csrfToken: options.csrfToken });
}
