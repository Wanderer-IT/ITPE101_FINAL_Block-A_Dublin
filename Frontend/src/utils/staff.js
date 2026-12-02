// Words and rules for the staff screens. The API enforces the same rules; this only keeps the buttons honest.
export const STAFF_STATUS_LABELS = {
  pending_payment: "Awaiting payment",
  paid: "Preparing",
  preparing: "Preparing",
  ready: "Ready",
  completed: "Done",
  cancelled: "Cancelled",
  expired: "Expired",
};
export const staffStatusLabel = (status) => STAFF_STATUS_LABELS[status] || status;
export const staffStatusTone = (status) => ({ completed: "ok", ready: "ok", paid: "warn", preparing: "info", pending_payment: "light", cancelled: "bad", expired: "bad" }[status] || "info");

// The one move that comes next for an order. Orders are never marked "paid" by hand: the payment provider does that.
export const NEXT_STEP = {
  paid: { to: "preparing", label: "Start preparing" }, // only old orders paid before payments started going straight to "preparing"
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "completed", label: "Mark as done" },
};

// The four tabs on the staff Orders page. "Preparing" = paid orders being made (including ready for pickup);
// "Cancelled" = cancelled by the customer plus unpaid orders that timed out.
export const ORDER_FILTERS = [
  { key: "all", label: "All", params: {} },
  { key: "preparing", label: "Preparing", params: { status: "in_progress" } },
  { key: "done", label: "Done", params: { status: "completed" } },
  { key: "cancelled", label: "Cancelled", params: { status: "called_off" } },
];

export const PAYMENT_METHOD_LABELS = { cash: "Pay at counter", card: "Card", ewallet: "E-wallet", maya: "Maya", gcash: "GCash" };

export function summarizeItems(items) {
  const byName = new Map();
  for (const i of items) byName.set(i.name, (byName.get(i.name) || 0) + i.quantity);
  const ranked = [...byName].sort((a, b) => b[1] - a[1]);
  const shown = ranked.slice(0, 2).map(([name, qty]) => (qty > 1 ? `${name} x${qty}` : name)).join(", ");
  return ranked.length > 2 ? `${shown} +${ranked.length - 2} more` : shown;
}

// ---- Menu availability (barista Menu page) ----
// The API stores one number per product: its stock. The three labels below are just names for ranges of that number,
// so the customer menu ("Sold out" / "Few left") and the admin Products badges always agree with what the barista set.
export const LOW_STOCK_AT = 5; // same cut-off the admin Products screen uses for its warning badge
export const RESTOCK_TO = 20; // stock given to an item when a barista marks it Available and it had little or none

export const AVAILABILITY = [
  { key: "available", label: "Available", tone: "ok" },
  { key: "low", label: "Low stock", tone: "warn" },
  { key: "out", label: "Out of stock", tone: "bad" },
];
export const availabilityMeta = (key) => AVAILABILITY.find((a) => a.key === key) || AVAILABILITY[0];

export function availabilityOf(product) {
  const stock = Number(product.stock);
  if (Number.isFinite(stock)) return stock <= 0 ? "out" : stock <= LOW_STOCK_AT ? "low" : "available";
  if (product.isAvailable === false) return "out"; // no stock number in the response: fall back to the public flags
  return product.lowStock ? "low" : "available";
}

// The stock number to save for a chosen status (keeps the current count when it already fits the status).
export function stockForAvailability(key, current) {
  const stock = Number(current) || 0;
  if (key === "out") return 0;
  if (key === "low") return stock >= 1 && stock <= LOW_STOCK_AT ? stock : LOW_STOCK_AT;
  return stock > LOW_STOCK_AT ? stock : RESTOCK_TO;
}

// ---- Customer Help inbox ----
export const HELP_FILTERS = [
  { key: "open", label: "Open", params: { status: "open" } },
  { key: "closed", label: "Resolved", params: { status: "closed" } },
  { key: "all", label: "All", params: { status: "all" } },
];
export const HELP_CHANNEL_LABELS = { email: "Email", chat: "Chat", call: "Call" };
