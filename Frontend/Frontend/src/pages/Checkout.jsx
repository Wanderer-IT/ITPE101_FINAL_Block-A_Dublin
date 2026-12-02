import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { assetUrl } from "../api/client";
import { checkoutApi, menuApi, rewardsApi } from "../api/endpoints";
import ErrorAlert from "../components/ErrorAlert";
import Icon from "../components/Icon";
import OrderConfirmedModal from "../components/OrderConfirmedModal";
import PageHeader from "../components/PageHeader";
import { TextField } from "../components/Field";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { useFetch } from "../hooks/useFetch";
import { fieldErrorsFrom, getErrorMessage } from "../utils/errors";
import { formatPeso } from "../utils/format";
import { newIdempotencyKey } from "../utils/idempotency";
import { estimatePoints } from "../utils/pricing";
import { validateAddress } from "../utils/validators";

const PAYMENTS = [
  { key: "ewallet", label: "E-Wallet", hint: "GCash / Maya Instant Pay", icon: "phone" },
  { key: "card", label: "Credit or Debit Card", hint: "Visa, Mastercard, JCB", icon: "card" },
  { key: "cash", label: "Cash", hint: "Pay at counter during pickup", icon: "cash", pickupOnly: true },
];

export default function Checkout() {
  const { user, refreshProfile } = useAuth();
  const { cart, refresh, applyCoupon, removeCoupon, openCart } = useCart();
  const { online } = useNetwork();
  const navigate = useNavigate();

  const [fulfillment, setFulfillment] = useState("pickup");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [branchId, setBranchId] = useState(1);
  const [address, setAddress] = useState(user?.address || "");
  const [note, setNote] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [claiming, setClaiming] = useState(null);
  const [confirmed, setConfirmed] = useState(null); // set when the order is placed without a redirect (pay at counter)
  const [couponError, setCouponError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [stockProblems, setStockProblems] = useState([]);
  const keyRef = useRef(null); // the Idempotency-Key of the current attempt

  const branches = useFetch((signal) => menuApi.branches(signal), []);
  const coupons = useFetch((signal) => rewardsApi.coupons({ status: "active" }, signal), [], { enabled: online });
  const catalog = useFetch((signal) => rewardsApi.catalog(signal), [], { enabled: online });

  // Ask the server for the price with the chosen fulfillment (delivery adds a fee). The server is the only calculator.
  useEffect(() => {
    if (!online || confirmed) return undefined;
    const controller = new AbortController();
    refresh(fulfillment, controller.signal).catch(() => {});
    return () => controller.abort();
  }, [fulfillment, online, refresh, confirmed]);

  // Cash only works for pickup.
  useEffect(() => { if (fulfillment === "delivery" && paymentMethod === "cash") setPaymentMethod(""); }, [fulfillment, paymentMethod]);

  // Any change to the order means a NEW attempt, so it gets a NEW key. Retrying the SAME order reuses the key.
  useEffect(() => { keyRef.current = null; }, [fulfillment, paymentMethod, branchId, address, note, cart.coupon?.code]);

  const empty = cart.items.length === 0;

  const applyCode = async (code) => {
    setCouponError("");
    try { await applyCoupon(code); await refresh(fulfillment); setCouponCode(""); } catch (err) { setCouponError(getErrorMessage(err)); }
  };
  // Tapping a reward tier you can afford claims it (spends the points on the server) and applies the new coupon to this order.
  const claimTier = async (reward) => {
    if (!reward.canRedeem || claiming) return;
    setClaiming(reward.id);
    setCouponError("");
    try {
      const { data } = await rewardsApi.redeem(reward.id);
      await applyCode(data.coupon.code);
      coupons.reload(); catalog.reload(); refreshProfile().catch(() => {});
    } catch (err) { setCouponError(getErrorMessage(err)); } finally { setClaiming(null); }
  };
  const dropCoupon = async () => { try { await removeCoupon(); await refresh(fulfillment); } catch { /* toast shown */ } };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !online) return; // the button is disabled while in flight, and we guard here as well
    const errors = {};
    if (!paymentMethod) errors.paymentMethod = "Choose how you want to pay";
    if (fulfillment === "delivery") { const msg = validateAddress(address); if (msg) errors.deliveryAddress = msg; }
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    setError(null);
    setStockProblems([]);
    const snapshot = cart.items.map((i) => ({ name: i.name, quantity: i.quantity }));
    keyRef.current = keyRef.current || newIdempotencyKey();
    const body = {
      fulfillment, paymentMethod, branchId: Number(branchId),
      ...(fulfillment === "pickup" ? { pickupTime: "ASAP" } : { deliveryAddress: address.trim() }),
      ...(cart.coupon ? { couponCode: cart.coupon.code } : {}), // the server re-validates it; the client never decides the discount
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    try {
      const { data } = await checkoutApi.submit(body, keyRef.current);
      if (data.payment.checkoutUrl) {
        window.location.href = data.payment.checkoutUrl; // hand over to Maya's hosted payment page (stay "submitting" while leaving)
        return;
      }
      // Placed with no online payment (pay at the counter): show the confirmation popup over the checkout screen.
      setConfirmed({
        orderNumber: data.order.orderNumber ?? data.order.id,
        items: data.order.items?.length ? data.order.items : snapshot,
        points: data.order.pointsEarned || estimatePoints(cart.pricing.total),
        total: formatPeso(data.order.pricing?.total ?? cart.pricing.total),
      });
      setSubmitting(false);
    } catch (err) {
      if (err.code && err.code.startsWith("COUPON_")) {
        setCouponError(getErrorMessage(err)); // shown inline in the coupon box; the coupon is dropped and the customer can pay without it
        setError(null);
      } else setError(err);
      setFieldErrors(fieldErrorsFrom(err));
      if (err.code === "INSUFFICIENT_STOCK" && Array.isArray(err.details)) setStockProblems(err.details);
      if (err.code === "CART_EMPTY") navigate("/products", { replace: true });
      if (err.status === 409 || err.status === 422) refresh(fulfillment).catch(() => {});
      setSubmitting(false);
    }
  };

  if (empty && !submitting && !confirmed) {
    return (
      <main className="page">
        <PageHeader title="Checkout" back />
        <div className="alert alert--warn" role="status"><p>Your cart is empty. <Link to="/products" className="link">Browse the menu</Link></p></div>
      </main>
    );
  }

  const total = cart.pricing.total;
  const cashDisabled = fulfillment === "delivery";
  const beans = estimatePoints(total);
  const balance = user?.pointsBalance ?? 0;
  const ownedCodes = new Set((coupons.data || []).map((c) => c.code));

  const leave = () => { refresh().catch(() => {}); };
  const closeConfirmed = () => { leave(); navigate("/", { replace: true }); };

  return (
    <>
    <main className="page page--with-bar co-page" inert={confirmed ? true : undefined}>
      <PageHeader title="Checkout" subtitle="Cart summary & payment" back right={<span className="co-count" aria-label={`${cart.itemCount} items`}>{cart.itemCount}</span>} />
      <form onSubmit={handleSubmit} noValidate className="stack">
        <div className="seg seg--card" role="radiogroup" aria-label="How do you want your order?">
          {[{ key: "pickup", label: "Pickup (10-15m)", icon: "store" }, { key: "delivery", label: "Delivery (30-40m)", icon: "bolt" }].map((o) => (
            <div key={o.key} className="seg__item">
              <input id={`ful-${o.key}`} type="radio" name="fulfillment" value={o.key} checked={fulfillment === o.key} onChange={() => setFulfillment(o.key)} />
              <label htmlFor={`ful-${o.key}`}><Icon name={o.icon} size={18} />{o.label}</label>
            </div>
          ))}
        </div>

        <section className="card co-card" aria-labelledby="sum-title">
          <div className="co-card__head"><h2 id="sum-title">Order Summary <span>({cart.itemCount} {cart.itemCount === 1 ? "drink" : "drinks"})</span></h2><button type="button" className="co-link" onClick={openCart}>Edit</button></div>
          <ul className="co-items">
            {cart.items.map((item) => (
              <li key={item.itemId} className="co-item">
                <span className="co-item__thumb" aria-hidden="true">{item.imageUrl ? <img src={assetUrl(item.imageUrl)} alt="" width="56" height="56" loading="lazy" decoding="async" crossOrigin="anonymous" /> : <Icon name="cup" size={24} />}</span>
                <div className="co-item__text">
                  <p><strong>{item.name}</strong> <span className="co-qty">x{item.quantity}</span></p>
                  {item.optionLabels?.length > 0 && <small>{item.optionLabels.join(" • ")}</small>}
                </div>
                <span className="co-item__price">{formatPeso(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        {fulfillment === "pickup" ? (
          <section className="card co-card stack" aria-labelledby="pick-title">
            <div className="co-card__head"><h2 id="pick-title">Pickup details</h2></div>
            <TextField as="select" label="Branch" value={branchId} onChange={(e) => setBranchId(e.target.value)} error={fieldErrors.branchId}>
              {(branches.data || [{ id: 1, name: "BGC High Street" }]).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </TextField>
          </section>
        ) : (
          <section className="card co-card stack" aria-labelledby="del-title">
            <div className="co-card__head"><h2 id="del-title">Delivery address</h2></div>
            <TextField as="textarea" rows={3} label="Where should we bring it?" value={address} onChange={(e) => setAddress(e.target.value)} error={fieldErrors.deliveryAddress} maxLength={200} />
          </section>
        )}

        <fieldset className="card co-card" aria-describedby={fieldErrors.paymentMethod ? "pay-err" : undefined}>
          <legend className="co-card__head"><span className="co-card__title">Payment Method</span><span className="co-tag">Secure</span></legend>
          <div className="co-options">
            {PAYMENTS.map((p) => {
              const disabled = p.pickupOnly && cashDisabled;
              return (
                <div key={p.key} className={`co-option${disabled ? " is-disabled" : ""}`}>
                  <input id={`pay-${p.key}`} type="radio" name="payment" value={p.key} checked={paymentMethod === p.key} disabled={disabled} onChange={() => { setPaymentMethod(p.key); setFieldErrors((f) => ({ ...f, paymentMethod: undefined })); }} />
                  <label htmlFor={`pay-${p.key}`}>
                    <span className="co-option__icon"><Icon name={p.icon} size={20} /></span>
                    <span className="co-option__text"><strong>{p.label}</strong><small>{disabled ? "Pickup orders only" : p.hint}</small></span>
                    <span className="co-radio" aria-hidden="true" />
                  </label>
                </div>
              );
            })}
          </div>
          {fieldErrors.paymentMethod && <small id="pay-err" className="field__error" role="alert">{fieldErrors.paymentMethod}</small>}
        </fieldset>

        <section className="card co-card" aria-labelledby="cp-title">
          <div className="co-card__head"><h2 id="cp-title">Coupon</h2><span className="co-pts" aria-label={`${balance} points`}>{balance} pts</span></div>

          {cart.coupon && (
            <div className="co-applied"><p><strong>{cart.coupon.code}</strong> <span>saves {formatPeso(cart.coupon.discount)}</span></p><button type="button" className="co-link" onClick={dropCoupon}>Remove</button></div>
          )}

          <div className="co-options" role="radiogroup" aria-label="Coupons and rewards">
            {(coupons.data || []).map((c) => (
              <div key={c.id} className="co-option co-option--coupon">
                <input id={`cpn-${c.id}`} type="radio" name="coupon" checked={cart.coupon?.code === c.code} onChange={() => applyCode(c.code)} />
                <label htmlFor={`cpn-${c.id}`}>
                  <span className="co-option__text"><strong>{c.title}</strong><small className="co-ready">Ready to use</small></span>
                  <span className="co-radio" aria-hidden="true" />
                </label>
              </div>
            ))}
            {(catalog.data || []).map((r) => {
              const locked = !r.canRedeem;
              return (
                <div key={r.id} className={`co-option co-option--coupon${locked ? " is-locked" : ""}`}>
                  <input id={`rw-${r.id}`} type="radio" name="coupon" checked={claiming === r.id} disabled={locked || Boolean(claiming) || !online} onChange={() => claimTier(r)} />
                  <label htmlFor={`rw-${r.id}`}>
                    <span className="co-option__text">
                      <strong>{r.title}</strong>
                      <span className="co-cost"><b>{r.pointsCost} pts</b>{r.perk && <small> • {r.perk}</small>}</span>
                    </span>
                    <span className="co-state">{locked ? <><Icon name="lock" size={14} /> Need {r.pointsNeeded} more pts</> : claiming === r.id ? "Claiming..." : "Ready to claim"}</span>
                    <span className="co-radio" aria-hidden="true" />
                  </label>
                </div>
              );
            })}
          </div>
          {catalog.data?.length > 0 && <small className="co-hint">Tap a reward you can afford to claim it and apply it to this order.</small>}

          {!cart.coupon && (
            <div className="coupon-form">
              <div className={`field ${couponError ? "field--error" : ""}`}>
                <label htmlFor="co-code" className="sr-only">Coupon code</label>
                <input id="co-code" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Have a code?" maxLength={32} />
              </div>
              <button type="button" className="btn btn--ghost" onClick={() => (couponCode.trim() ? applyCode(couponCode.trim()) : setCouponError("Enter a coupon code"))}>Apply</button>
            </div>
          )}
          {couponError && <small className="field__error" role="alert">{couponError}</small>}
          {cart.couponWarning && <small className="field__error" role="alert">{cart.couponWarning.message}</small>}
        </section>

        <TextField label="Note for the barista (optional)" value={note} maxLength={140} onChange={(e) => setNote(e.target.value)} />

        <section className="card co-card co-summary" aria-label="Price breakdown">
          <div className="co-summary__row"><span>Subtotal ({cart.itemCount} items)</span><span>{formatPeso(cart.pricing.subtotal)}</span></div>
          {cart.pricing.discount > 0 && <div className="co-summary__row co-summary__row--good"><span>Discount</span><span>-{formatPeso(cart.pricing.discount)}</span></div>}
          {fulfillment === "delivery" && <div className="co-summary__row"><span>Delivery fee</span><span>{cart.pricing.deliveryFee > 0 ? formatPeso(cart.pricing.deliveryFee) : "Free"}</span></div>}
          <div className="co-summary__row"><span>Loyalty Beans Earned</span><span>+{beans} pts</span></div>
          <div className="co-summary__total"><div><strong>Total</strong><small>VAT inclusive</small></div><strong>{formatPeso(total)}</strong></div>
        </section>
        <small className="muted center">The final amount and points are confirmed by our server when you place the order.</small>

        {error && <ErrorAlert error={error} />}
        {stockProblems.length > 0 && (
          <ul className="alert alert--bad plain-list" role="alert">
            {stockProblems.map((p) => <li key={p.productId}>{p.name}: you asked for {p.requested}, only {p.available} left.</li>)}
            <li><button type="button" className="link link--btn" onClick={openCart}>Review your cart</button> (we've refreshed it with the latest stock)</li>
          </ul>
        )}

        <div className="action-bar action-bar--column">
          {!online && <small className="muted">Checkout needs an internet connection.</small>}
          <button type="submit" className="co-pay" disabled={submitting || !online} title={online ? undefined : "Reconnect to place your order"}>
            {submitting ? "Please wait..." : <>{paymentMethod === "cash" ? "PLACE ORDER" : "PAY ORDER"} <span aria-hidden="true">•</span> {formatPeso(total)} <Icon name="arrow" size={20} /></>}
          </button>
        </div>
      </form>

    </main>
    {confirmed && (
      <OrderConfirmedModal orderNumber={confirmed.orderNumber} items={confirmed.items} points={confirmed.points} total={confirmed.total} onClose={closeConfirmed} onLeave={leave} />
    )}
    </>
  );
}