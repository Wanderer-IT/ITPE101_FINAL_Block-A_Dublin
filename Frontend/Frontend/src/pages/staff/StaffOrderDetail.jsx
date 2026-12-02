import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { staffApi } from "../../api/endpoints";
import BottomSheet from "../../components/BottomSheet";
import EmptyState from "../../components/EmptyState";
import ErrorAlert from "../../components/ErrorAlert";
import PageHeader from "../../components/PageHeader";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffStatus from "../../components/StaffStatus";
import { useAuth } from "../../context/AuthContext";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useToast } from "../../context/ToastContext";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/errors";
import { formatDateTime, formatPeso } from "../../utils/format";
import { NEXT_STEP, PAYMENT_METHOD_LABELS, staffStatusLabel } from "../../utils/staff";

const PAYMENT_LABELS = { pending: "Waiting for payment", paid: "Paid", pay_on_pickup: "Collect at the counter", cancelled: "Cancelled", refund_pending: "Refund pending" };
const ACTORS = { customer: "Customer", barista: "Barista", admin: "Admin", gateway: "Payment provider", system: "System" };

export default function StaffOrderDetail() {
  const { id } = useParams();
  const { online } = useNetwork();
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const { data: order, loading, error, reload, setData } = useFetch((signal) => staffApi.order(id, signal), [id], { enabled: online });
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Keep a live order fresh while it is open on the counter screen.
  useEffect(() => {
    if (!order?.isActive || !online) return undefined;
    const timer = setInterval(reload, 10000);
    return () => clearInterval(timer);
  }, [order?.isActive, online, reload]);

  const move = async (to) => {
    setBusy(true);
    try {
      const { data } = await staffApi.setStatus(id, to);
      setData(data);
      setConfirmOpen(false);
      toast(`Order is now ${staffStatusLabel(to).toLowerCase()}`);
    } catch (e) {
      toast(getErrorMessage(e), e.status === 409 ? "warn" : "bad");
      if (e.status === 409) { setConfirmOpen(false); reload(); }
    } finally { setBusy(false); }
  };

  const back = <Link to="/staff/orders" className="btn btn--primary">Customer orders</Link>;
  if (!online && !order) return <main className="page"><PageHeader title="Order" back /><div className="alert alert--warn" role="status"><p>Reconnect to see this order.</p></div></main>;
  if (loading && !order) return <main className="page"><PageHeader title="Order" back /><SkeletonLoader variant="detail" /></main>;
  if (error?.status === 404) return <main className="page"><PageHeader title="Order" back /><EmptyState icon="bag" title="Order not found" action={back} /></main>;
  if (error && !order) return <main className="page"><PageHeader title="Order" back /><ErrorAlert error={error} onRetry={reload} /></main>;
  if (!order) return null;

  const next = NEXT_STEP[order.status];
  const canCancel = isAdmin && order.status === "pending_payment";

  return (
    <main className="page">
      <PageHeader title={order.orderNumber} subtitle={formatDateTime(order.createdAt)} back right={<StaffStatus status={order.status} />} />

      {order.payment.flag && (
        <div className="alert alert--warn" role="alert"><p>The paid amount does not match this order (expected {formatPeso(order.payment.flag.expectedAmount)}). Check with an admin before serving.</p></div>
      )}

      <section className="card" aria-labelledby="customer-title">
        <h2 id="customer-title" className="section__title">Customer</h2>
        <dl className="facts">
          <div><dt>Name</dt><dd>{order.customer?.fullName || "Unknown"}</dd></div>
          {order.customer?.phone && <div><dt>Phone</dt><dd><a className="link" href={`tel:${order.customer.phone}`}>{order.customer.phone}</a></dd></div>}
          <div><dt>Pickup code</dt><dd><strong>{order.pickupCode}</strong></dd></div>
        </dl>
      </section>

      <section className="card" aria-labelledby="items-title">
        <h2 id="items-title" className="section__title">Items to make</h2>
        <ul className="plain-list">
          {order.items.map((item, idx) => (
            <li key={`${item.productId}-${idx}`} className="list-row">
              <div>
                <strong>{item.name}</strong> <span className="badge">x{item.quantity}</span>
                {item.optionLabels.length > 0 && <p className="muted">{item.optionLabels.join(" · ")}</p>}
                {item.note && <p className="muted">Note: {item.note}</p>}
              </div>
              <span className="price">{formatPeso(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        {order.note && <p className="muted staff-note">Order note: {order.note}</p>}
      </section>

      <section className="card summary" aria-label="Price breakdown">
        <div className="summary__row"><span>Subtotal</span><span>{formatPeso(order.pricing.subtotal)}</span></div>
        {order.pricing.discount > 0 && <div className="summary__row summary__row--good"><span>Discount {order.coupon ? `(${order.coupon.code})` : ""}</span><span>-{formatPeso(order.pricing.discount)}</span></div>}
        {order.pricing.deliveryFee > 0 && <div className="summary__row"><span>Delivery fee</span><span>{formatPeso(order.pricing.deliveryFee)}</span></div>}
        <div className="summary__row summary__row--total"><span>Total</span><span>{formatPeso(order.pricing.total)}</span></div>
      </section>

      <section className="card" aria-labelledby="info-title">
        <h2 id="info-title" className="section__title">Details</h2>
        <dl className="facts">
          <div><dt>{order.fulfillment === "pickup" ? "Pickup at" : "Delivery from"}</dt><dd>{order.branchName}</dd></div>
          {order.fulfillment === "pickup"
            ? <div><dt>Pickup time</dt><dd>{order.pickupTime === "ASAP" ? "As soon as possible" : order.pickupTime}</dd></div>
            : <div><dt>Deliver to</dt><dd>{order.deliveryAddress}</dd></div>}
          <div><dt>Payment</dt><dd>{PAYMENT_METHOD_LABELS[order.payment.method] || order.payment.method} · {PAYMENT_LABELS[order.payment.status] || order.payment.status}</dd></div>
        </dl>
      </section>

      <section className="card" aria-labelledby="history-title">
        <h2 id="history-title" className="section__title">History</h2>
        <ul className="plain-list">
          {[...order.statusHistory].reverse().map((h, i) => (
            <li key={`${h.status}-${i}`} className="list-row">
              <div><strong>{staffStatusLabel(h.status)}</strong><p className="muted">{ACTORS[h.actor?.type] || "System"}</p></div>
              <span className="muted">{formatDateTime(h.at)}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="stack">
        {next && <button type="button" className="btn btn--primary btn--block" disabled={!online || busy} onClick={() => move(next.to)}>{busy ? "Saving..." : next.label}</button>}
        {order.status === "pending_payment" && !canCancel && <p className="muted center">Waiting for the customer to pay. Nothing to do yet.</p>}
        {canCancel && <button type="button" className="btn btn--ghost btn--block btn--danger" disabled={!online || busy} onClick={() => setConfirmOpen(true)}>Cancel order</button>}
        <Link to="/staff/orders" className="btn btn--ghost btn--block">Back to orders</Link>
      </div>

      <BottomSheet open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Cancel this order?">
        <div className="stack">
          <p>The customer has not paid yet. The items go back on the shelf and the customer is notified.</p>
          <button type="button" className="btn btn--danger btn--block" onClick={() => move("cancelled")} disabled={busy}>{busy ? "Cancelling..." : "Yes, cancel order"}</button>
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setConfirmOpen(false)}>Keep order</button>
        </div>
      </BottomSheet>
    </main>
  );
}
