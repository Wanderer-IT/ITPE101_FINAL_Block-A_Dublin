const { contactMessages, orders } = require("../repositories");
const { nowIso, paginate } = require("../utils/helpers");
const { UnprocessableError, NotFoundError } = require("../utils/errors");

const HELP_STATUSES = ["open", "closed"];
const ticketOf = (m) => `CT-${1000 + m.id}`;

exports.channels = () => ({
  chat: { label: "Chat with a barista", hours: "7:00 AM - 9:00 PM daily" },
  call: { label: "Call us", phone: "+63 2 8123 4567", hours: "7:00 AM - 9:00 PM daily" },
  email: { label: "Email us", address: "hello@brewgo.example", responseTime: "within 24 hours" },
});

exports.create = async (body, user) => {
  if (body.orderId !== undefined) {
    const order = await orders.findById(body.orderId);
    if (!order || !user || order.userId !== user.id) {
      throw new UnprocessableError("Please fix the highlighted fields", "VALIDATION_ERROR", [{ field: "orderId", message: "orderId does not match one of your orders" }]);
    }
  }
  const message = await contactMessages.create({
    userId: user ? user.id : null, name: body.name, email: body.email.toLowerCase(), message: body.message,
    channel: body.channel || "email", orderId: body.orderId || null, status: "open", createdAt: nowIso(),
  });
  return { ticketId: `CT-${1000 + message.id}`, status: message.status, channel: message.channel, createdAt: message.createdAt };
};

// ---- Staff: "Customer Help" inbox (admin and barista) ----
const staffView = (m, orderNumber) => ({
  id: m.id, ticketId: ticketOf(m), name: m.name, email: m.email, message: m.message, channel: m.channel,
  status: m.status, orderId: m.orderId || null, orderNumber: orderNumber || null, isCustomerAccount: Boolean(m.userId), createdAt: m.createdAt,
});

exports.HELP_STATUSES = HELP_STATUSES;

exports.listForStaff = async ({ status, search }, paging) => {
  const term = search ? String(search).trim().toLowerCase() : "";
  const all = await contactMessages.findAll();
  const filtered = all
    .filter((m) => !status || status === "all" || m.status === status)
    .filter((m) => !term || [ticketOf(m), m.name, m.email, m.message].some((f) => String(f).toLowerCase().includes(term)))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id - a.id);
  const { items, meta } = paginate(filtered, paging);
  const linked = await orders.findByIds(items.map((m) => m.orderId).filter(Boolean));
  const numberOf = new Map(linked.map((o) => [o.id, o.orderNumber]));
  return {
    items: items.map((m) => staffView(m, numberOf.get(m.orderId))),
    meta: { ...meta, open: all.filter((m) => m.status === "open").length, closed: all.filter((m) => m.status === "closed").length },
  };
};

exports.setStatus = async (id, status) => {
  const found = await contactMessages.findById(id);
  if (!found) throw new NotFoundError("Help request");
  const saved = (await contactMessages.update(found.id, { status })) || { ...found, status };
  const order = saved.orderId ? await orders.findById(saved.orderId) : null;
  return staffView(saved, order && order.orderNumber);
};
