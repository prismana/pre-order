import type { OrderStatus } from "../db/schema";
import { e } from "../lib/html";
import { STATUS_META } from "../lib/format";

const ICONS: Record<string, string> = {
  sparkles:
    '<path d="M12 3l1.9 4.6L18.5 9.5 13.9 11.4 12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/><path d="M18.5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  download: '<path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M4.5 17.5v1a2 2 0 002 2h11a2 2 0 002-2v-1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  users:
    '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M16 5.2a3.5 3.5 0 010 6.6M18 14.7c2.1.7 3.5 2.4 3.5 4.8"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 9a1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  logout: '<path d="M9 4.5H6a2 2 0 00-2 2v11a2 2 0 002 2h3"/><path d="M15 8l4 4-4 4M19 12H9"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  alert: '<path d="M12 3.5L21.5 20h-19L12 3.5z"/><path d="M12 9.5v4.5M12 17.2h.01"/>',
  shield: '<path d="M12 3l7 3v5.5c0 4.2-2.9 7.9-7 9.5-4.1-1.6-7-5.3-7-9.5V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  filter: '<path d="M4 5h16l-6 7v6l-4 2v-8L4 5z"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
  chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
  chevronRight: '<path d="M9 6l6 6-6 6"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  refresh: '<path d="M20 12a8 8 0 10-2.34 5.66"/><path d="M20 5v6h-6"/>',
};

export function svgIcon(name: keyof typeof ICONS | string, className = "h-5 w-5"): string {
  const path = ICONS[name] ?? ICONS.check;
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

export function whatsappIcon(className = "h-5 w-5"): string {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.47-.89-.79-1.48-1.77-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.7.3 1.26.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.42.25-.69.25-1.29.18-1.41-.08-.12-.28-.2-.58-.35M12.05 21.8h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 01-1.51-5.26c0-5.45 4.44-9.88 9.9-9.88 2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 012.9 6.99c0 5.45-4.44 9.88-9.89 9.88M20.46 3.53A11.82 11.82 0 0012.05 0C5.5 0 .16 5.34.15 11.9c0 2.1.55 4.14 1.59 5.94L.06 24l6.3-1.65a11.88 11.88 0 005.69 1.45h.01c6.55 0 11.89-5.34 11.9-11.9a11.82 11.82 0 00-3.48-8.41"/></svg>`;
}

export function publicHeader(storeName: string): string {
  return `<header class="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur">
  <div class="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
    <a href="/" class="flex items-center gap-2.5">
      <span class="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">${svgIcon("sparkles", "h-5 w-5")}</span>
      <span class="text-sm font-bold text-slate-900 sm:text-base">${e(storeName)}</span>
    </a>
    <a href="/admin/login" class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600">Admin</a>
  </div>
</header>`;
}

export function publicFooter(storeName: string): string {
  return `<footer class="border-t border-slate-200 bg-white">
  <div class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6">
    <p>&copy; ${new Date().getFullYear()} ${e(storeName)}. Semua hak dilindungi.</p>
    <p>Butuh bantuan? Hubungi admin kami via WhatsApp.</p>
  </div>
</footer>`;
}

export function adminHeader(options: {
  username: string;
  active: "dashboard" | "settings";
  csrfToken: string;
  storeName: string;
}): string {
  const navItem = (href: string, label: string, key: "dashboard" | "settings", iconName: string) => {
    const active = options.active === key;
    const cls = active
      ? "bg-indigo-50 text-indigo-700"
      : "text-slate-500 hover:bg-slate-100 hover:text-slate-800";
    return `<a href="${href}" class="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${cls}">${svgIcon(iconName, "h-4 w-4")}<span>${label}</span></a>`;
  };

  return `<header class="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
  <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
    <div class="flex min-w-0 items-center gap-5">
      <a href="/admin/dashboard" class="flex min-w-0 items-center gap-2.5">
        <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm">${svgIcon("sparkles", "h-5 w-5")}</span>
        <span class="min-w-0 leading-tight">
          <span class="block truncate text-sm font-bold text-slate-900">${e(options.storeName)}</span>
          <span class="block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Admin Panel</span>
        </span>
      </a>
      <nav class="hidden items-center gap-1 md:flex">
        ${navItem("/admin/dashboard", "Dashboard", "dashboard", "chart")}
        ${navItem("/admin/settings", "Pengaturan", "settings", "settings")}
      </nav>
    </div>
    <div class="flex items-center gap-2">
      <a href="/" target="_blank" rel="noopener" class="hidden rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-900 sm:inline-flex">Lihat toko</a>
      <span class="hidden items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 md:inline-flex">${svgIcon("shield", "h-4 w-4")}${e(options.username)}</span>
      <form method="post" action="/admin/logout">
        <input type="hidden" name="_csrf" value="${e(options.csrfToken)}" />
        <button type="submit" class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-700">
          ${svgIcon("logout", "h-4 w-4")}<span class="hidden sm:inline">Logout</span>
        </button>
      </form>
    </div>
  </div>
  <div class="flex items-center gap-1 border-t border-slate-100 px-4 py-2 md:hidden">
    ${navItem("/admin/dashboard", "Dashboard", "dashboard", "chart")}
    ${navItem("/admin/settings", "Pengaturan", "settings", "settings")}
  </div>
</header>`;
}

export function statusBadge(status: OrderStatus): string {
  const meta = STATUS_META[status];
  return `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ring-inset ${meta.badge}"><span class="h-1.5 w-1.5 rounded-full ${meta.dot}"></span>${e(meta.label)}</span>`;
}

export function alertBox(kind: "error" | "success" | "info", message: string): string {
  const styles = {
    error: "border-rose-200 bg-rose-50 text-rose-700",
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    info: "border-sky-200 bg-sky-50 text-sky-700",
  }[kind];
  const iconName = kind === "error" ? "alert" : kind === "success" ? "check" : "clock";
  return `<div class="flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${styles}" role="${kind === "error" ? "alert" : "status"}">
  <span class="mt-0.5 shrink-0">${svgIcon(iconName, "h-4 w-4")}</span>
  <span>${e(message)}</span>
</div>`;
}

export function quotaBar(used: number, quota: number, tone: "light" | "dark" = "light"): string {
  const percent = quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0;
  const track = tone === "dark" ? "bg-white/15" : "bg-slate-100";
  const fill =
    percent >= 100
      ? "bg-rose-500"
      : percent >= 80
        ? "bg-amber-400"
        : tone === "dark"
          ? "bg-indigo-400"
          : "bg-indigo-500";

  return `<div class="h-2 w-full overflow-hidden rounded-full ${track}">
    <div class="h-full rounded-full ${fill} transition-all duration-500" style="width: ${percent}%"></div>
  </div>`;
}
