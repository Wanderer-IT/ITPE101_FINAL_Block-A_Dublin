const { userCoupons, promoCoupons } = require("../repositories");
const { withLock } = require("../utils/mutex");
const { UnprocessableError, ConflictError, NotFoundError } = require("../utils/errors");
const { nowIso } = require("../utils/helpers");

const countOf = (list, id) => list.filter((x) => x === id).length;
const limitOf = (record) => (record.perCustomerLimit === undefined ? 1 : record.perCustomerLimit);

function assertPromoUsable(record, user, subtotal) {
  if (record.active === false) throw new UnprocessableError("This coupon is not active", "COUPON_INACTIVE");
  if (Date.parse(record.expiresAt) < Date.now()) throw new UnprocessableError("This coupon has expired", "COUPON_EXPIRED");
  if (record.usageLimit != null && record.usedBy.length >= record.usageLimit) {
    throw new UnprocessableError("This coupon has been fully redeemed", "COUPON_EXHAUSTED");
  }
  const mine = countOf(record.usedBy, user.id);
  if (mine >= limitOf(record)) {
    throw new UnprocessableError(
      limitOf(record) === 1 ? "You have already used this coupon" : `You can use this coupon at most ${limitOf(record)} times`,
      limitOf(record) === 1 ? "COUPON_ALREADY_USED" : "COUPON_CUSTOMER_LIMIT");
  }
  if (subtotal !== undefined && subtotal < record.minSpend) {
    throw new UnprocessableError(`Spend at least ₱${record.minSpend} to use this coupon`, "COUPON_MIN_SPEND", { minSpend: record.minSpend, subtotal });
  }
}

exports.resolve = async (rawCode, user, subtotal) => {
  const code = String(rawCode).trim().toUpperCase();
  let kind = "reward";
  let record = await userCoupons.findByCode(code);
  if (record && record.userId !== user.id) record = undefined;
  if (!record) {
    kind = "promo";
    record = await promoCoupons.findByCode(code);
  }
  if (!record) throw new UnprocessableError("That coupon code is not valid", "COUPON_INVALID");

  if (kind === "reward") {
    if (Date.parse(record.expiresAt) < Date.now()) throw new UnprocessableError("This coupon has expired", "COUPON_EXPIRED");
    if (record.status === "used") throw new UnprocessableError("You have already used this coupon", "COUPON_ALREADY_USED");
    if (subtotal < record.minSpend) {
      throw new UnprocessableError(`Spend at least ₱${record.minSpend} to use this coupon`, "COUPON_MIN_SPEND", { minSpend: record.minSpend, subtotal });
    }
  } else {
    assertPromoUsable({ ...record, usedBy: record.usedBy || [] }, user, subtotal);
  }
  return { code, kind, id: record.id, title: record.title, type: record.type, value: record.value };
};

const changePromoUsers = (promoId, change) =>
  withLock(`promo:${promoId}`, async () => {
    const promo = await promoCoupons.findById(promoId);
    if (promo) await promoCoupons.update(promo.id, { usedBy: change(promo.usedBy || []) });
  });

exports.markUsed = async (coupon, user, orderId) => {
  if (!coupon) return;
  if (coupon.kind === "reward") {
    await userCoupons.update(coupon.id, { status: "used", usedOrderId: orderId });
    return;
  }
  await withLock(`promo:${coupon.id}`, async () => {
    const promo = await promoCoupons.findById(coupon.id);
    if (!promo) throw new UnprocessableError("That coupon code is not valid", "COUPON_INVALID");
    const usedBy = promo.usedBy || [];
    assertPromoUsable({ ...promo, usedBy }, user);
    await promoCoupons.update(promo.id, { usedBy: [...usedBy, user.id] });
  });
};

exports.release = async (coupon, userId) => {
  if (!coupon) return;
  if (coupon.kind === "reward") { await userCoupons.update(coupon.id, { status: "active", usedOrderId: null }); return; }
  await changePromoUsers(coupon.id, (usedBy) => {
    const i = usedBy.indexOf(userId);
    return i === -1 ? usedBy : [...usedBy.slice(0, i), ...usedBy.slice(i + 1)];
  });
};

const view = (c) => ({
  id: c.id, code: c.code, title: c.title, type: c.type, value: c.value, minSpend: c.minSpend, expiresAt: c.expiresAt,
  usageLimit: c.usageLimit == null ? null : c.usageLimit, perCustomerLimit: limitOf(c), active: c.active !== false,
  usageCount: (c.usedBy || []).length,
  remaining: c.usageLimit == null ? null : Math.max(0, c.usageLimit - (c.usedBy || []).length),
  expired: Date.parse(c.expiresAt) < Date.now(), createdAt: c.createdAt || null,
});
exports.toView = view;
