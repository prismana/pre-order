const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

function formatIDR(value) {
  const numeric = Number(value);
  return idrFormatter.format(Number.isFinite(numeric) ? numeric : 0);
}

document.addEventListener("alpine:init", () => {
  window.Alpine.data("preOrderForm", () => ({
    items: [],
    remaining: 0,
    maxPerOrder: 50,
    closed: false,
    itemId: "",
    quantity: 1,

    init() {
      const config = document.getElementById("preorder-config");
      if (config) {
        try {
          const parsed = JSON.parse(config.textContent || "{}");
          this.items = Array.isArray(parsed.items) ? parsed.items : [];
          this.remaining = Number(parsed.remaining) || 0;
          this.maxPerOrder = Number(parsed.maxPerOrder) || 50;
          this.closed = Boolean(parsed.closed);
        } catch (error) {
          console.warn("[preorder] unable to read form config", error);
        }
      }

      this.itemId = this.$el.dataset.itemId || "";
      const initial = Number.parseInt(this.$el.dataset.quantity || "1", 10);
      this.quantity = Number.isFinite(initial) && initial > 0 ? initial : 1;
    },

    get selected() {
      return this.items.find((item) => item.id === this.itemId) || null;
    },

    get max() {
      return Math.max(1, Math.min(this.maxPerOrder, this.remaining));
    },

    get total() {
      if (!this.selected) return 0;
      const quantity = Number(this.quantity) || 0;
      return this.selected.price * quantity;
    },

    get overQuota() {
      return (Number(this.quantity) || 0) > this.remaining;
    },

    get invalid() {
      const quantity = Number(this.quantity) || 0;
      return (
        this.closed ||
        !this.selected ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > this.maxPerOrder ||
        this.overQuota
      );
    },

    inc() {
      this.quantity = Math.min(this.max, (Number(this.quantity) || 0) + 1);
    },

    dec() {
      this.quantity = Math.max(1, (Number(this.quantity) || 1) - 1);
    },

    formatIDR,
  }));

  window.Alpine.data("settingsForm", () => ({
    itemsText: "",

    init() {
      this.itemsText = this.$refs.items?.value ?? "";
    },

    get parsedItems() {
      try {
        const value = JSON.parse(this.itemsText);
        return Array.isArray(value) ? value : null;
      } catch {
        return null;
      }
    },

    get itemsValid() {
      const items = this.parsedItems;
      if (!items || items.length === 0) return false;
      return items.every(
        (item) =>
          item &&
          typeof item.id === "string" &&
          item.id.length > 0 &&
          typeof item.name === "string" &&
          item.name.length > 0 &&
          Number.isFinite(item.price) &&
          item.price >= 0,
      );
    },

    get itemCount() {
      return this.parsedItems?.length ?? 0;
    },

    get itemsTotal() {
      return (this.parsedItems ?? []).reduce(
        (sum, item) => sum + (Number(item?.price) || 0),
        0,
      );
    },

    formatIDR,
  }));
});

// Surface HTMX failures (e.g. session expired) instead of failing silently.
document.addEventListener("htmx:responseError", (event) => {
  const status = event.detail?.xhr?.status;
  if (status === 403 || status === 401) {
    window.location.reload();
  }
});
