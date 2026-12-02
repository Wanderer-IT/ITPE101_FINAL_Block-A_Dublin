const crypto = require("crypto");
const config = require("../config");
const { webhookEvents } = require("../repositories");
const { withLock } = require("../utils/mutex");
const paymentService = require("./paymentService");
const { nowIso } = require("../utils/helpers");
const { UnauthorizedError } = require("../utils/errors");

const KNOWN_TYPES = /^(checkout_session\.)?payment\.(paid|failed|cancelled|expired)$/;

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

exports.sign = (rawBody, secret = config.webhookSecret) =>
  crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

exports.verifySignature = (rawBody, header) => {
  const fail = () => new UnauthorizedError("Invalid webhook signature", "WEBHOOK_SIGNATURE_INVALID");
  if (!config.webhookSecret || !header || !rawBody) throw fail();
  const given = String(header).replace(/^sha256=/i, "").trim();
  if (!safeEqual(given, exports.sign(rawBody))) throw fail();
};

exports.verifyToken = (token) => {
  if (!config.webhookSecret || !token || !safeEqual(token, config.webhookSecret)) {
    throw new UnauthorizedError("Invalid webhook token", "WEBHOOK_UNAUTHORIZED");
  }
};

exports.receive = ({ provider, eventId, type, sessionId, reference, known = KNOWN_TYPES.test(type) }) =>
  withLock(`webhook:${provider}:${eventId}`, async () => {
    const key = `${provider}:${eventId}`;
    let event = await webhookEvents.findByEventId(key);
    if (event && event.status === "processed") {
      await webhookEvents.update(event.id, { deliveries: event.deliveries + 1, lastDeliveredAt: nowIso() });
      return { received: true, duplicate: true, applied: false, status: "processed" };
    }
    if (event) {
      event = await webhookEvents.update(event.id, { deliveries: event.deliveries + 1, lastDeliveredAt: nowIso() });
    } else {
      try {
        event = await webhookEvents.create({ eventId: key, provider, type, sessionId: sessionId || null, reference: reference || null, status: "received", deliveries: 1, receivedAt: nowIso() });
      } catch (error) {
        if (error.code === "DUPLICATE_RECORD") return { received: true, duplicate: true, applied: false, status: "processed" };
        throw error;
      }
    }
    if (!known) {
      await webhookEvents.update(event.id, { status: "ignored" });
      return { received: true, duplicate: false, applied: false, status: "ignored" };
    }
    try {
      const { applied, order } = await paymentService.handleWebhook({ sessionId, reference });
      const status = applied || (order && order.status !== "pending_payment") ? "processed" : order ? "unverified" : "unmatched";
      await webhookEvents.update(event.id, { status, orderId: order ? order.id : null, processedAt: nowIso() });
      return { received: true, duplicate: false, applied, status };
    } catch (error) {
      console.error(`[webhook] ${key}: ${error.message}`);
      await webhookEvents.update(event.id, { status: "failed", error: String(error.code || error.message).slice(0, 120) });
      return { received: true, duplicate: false, applied: false, status: "failed" };
    }
  });

exports.KNOWN_TYPES = KNOWN_TYPES;
