import { jsonForScript } from "../lib/html";

export interface LayoutOptions {
  title: string;
  body: string;
  csrfToken?: string;
  bodyClass?: string;
  headExtra?: string;
}

const TAILWIND_CONFIG = `tailwind.config = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 16px 40px -24px rgb(15 23 42 / 0.28)",
      },
    },
  },
};`;

export function layout(options: LayoutOptions): string {
  const csrfAttributes = options.csrfToken
    ? ` hx-headers='${jsonForScript({ "X-CSRF-Token": options.csrfToken })}'`
    : "";

  return `<!DOCTYPE html>
<html lang="id" class="scroll-smooth">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${options.title}</title>
  <meta name="description" content="Halaman pre-order resmi. Cek batch aktif, kuota, dan lakukan pemesanan dalam satu menit." />
  <meta name="theme-color" content="#4f46e5" />
  <link rel="icon" href="/static/favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/static/app.css" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script>${TAILWIND_CONFIG}</script>
  <script src="/static/app.js" defer></script>
  <script src="https://cdn.jsdelivr.net/npm/htmx.org@2.0.4/dist/htmx.min.js" defer></script>
  <script src="https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/cdn.min.js" defer></script>
  ${options.headExtra ?? ""}
</head>
<body class="min-h-screen bg-slate-50 text-slate-800 antialiased ${options.bodyClass ?? ""}"${csrfAttributes}>
${options.body}
</body>
</html>`;
}
