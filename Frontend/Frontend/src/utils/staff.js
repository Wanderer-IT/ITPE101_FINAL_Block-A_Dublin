// Words and rules for the staff screens. The API enforces the same rules; this only keeps the buttons honest.
export const STAFF_STATUS_LABELS = {
  pending_payment: "Awaiting payment",
  paid: "New order",
  preparing: "Preparing",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
};
export const staffStatusLabel = (status) => STAFF_STATUS_LABELS[status] || status;
export const staffStatusTone = (status) => ({ completed: "ok", ready: "ok", paid: "warn", preparing: "info", pending_payment: "light", cancelled: "bad", expired: "bad" }[status] || "info");

// The one move that comes next for an order. Orders are never marked "paid" by hand: the payment provider does that.
export const NEXT_STEP = {
  paid: { to: "preparing", label: "Start preparing" },
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "completed", label: "Complete order" },
};

export const ORDER_FILTERS = [
  { key: "active", label: "Active", params: { status: "active" } },
  { key: "paid", label: "New", params: { status: "paid" } },
  { key: "preparing", label: "Preparing", params: { status: "preparing" } },
  { key: "ready", label: "Ready", params: { status: "ready" } },
  { key: "past", label: "Past", params: { status: "past" } },
  { key: "all", label: "All", params: {} },
];

export const PAYMENT_METHOD_LABELS = { cash: "Pay at counter", card: "Card", ewallet: "E-wallet", maya: "Maya", gcash: "GCash" };

export function summarizeItems(items) {
  const byName = new Map();
  for (const i of items) byName.set(i.name, (byName.get(i.name) || 0) + i.quantity);
  const ranked = [...byName].sort((a, b) => b[1] - a[1]);
  const shown = ranked.slice(0, 2).map(([name, qty]) => (qty > 1 ? `${name} x${qty}` : name)).join(", ");
  return ranked.length > 2 ? `${shown} +${ranked.length - 2} more` : shown;
}
