import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { staffApi } from "../../api/endpoints";
import EmptyState from "../../components/EmptyState";
import ErrorAlert from "../../components/ErrorAlert";
import Icon from "../../components/Icon";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffHeader from "../../components/StaffHeader";
import StaffStatus from "../../components/StaffStatus";
import { useAuth } from "../../context/AuthContext";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useToast } from "../../context/ToastContext";
import { useDebounce } from "../../hooks/useDebounce";
import { usePagedList } from "../../hooks/usePagedList";
import { getErrorMessage } from "../../utils/errors";
import { formatPeso, relativeDay } from "../../utils/format";
import { NEXT_STEP, ORDER_FILTERS, PAYMENT_METHOD_LABELS, summarizeItems } from "../../utils/staff";

const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });

// The Orders page for staff: every CUSTOMER's order, newest first (this replaces the customer's "Order History").
export default function StaffOrders() {
  const { online } = useNetwork();
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const [filter, setFilter] = useState("active");
  const [term, setTerm] = useState("");
  const search = useDebounce(term.trim(), 350);
  const [busyId, setBusyId] = useState(null);

  const params = ORDER_FILTERS.find((f) => f.key === filter).params;
  const list = usePagedList(
    (page, signal) => staffApi.orders({ ...params, search: search || undefined, page, limit: 10 }, signal),
    `${filter}|${search}`,
    { enabled: online }
  );

  // A busy counter needs fresh data: look again every 15 seconds while this page is open.
  useEffect(() => {
    if (!online) return undefined;
    const timer = setInterval(() => list.reload(), 15000);
    return () => clearInterval(timer);
  }, [online, filter, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const move = async (order, to) => {
    setBusyId(order.id);
    try {
      await staffApi.setStatus(order.id, to);
      toast(`${order.orderNumber} is now ${to}`);
      list.reload();
    } catch (e) {
      toast(getErrorMessage(e), e.status === 409 ? "warn" : "bad");
      if (e.status === 409) list.reload(); // someone else already moved it: show the latest
    } finally { setBusyId(null); }
  };

  return (
    <main className="page page--screen orders-page">
      <StaffHeader title="Customer Orders" />

      {!online && <div className="alert alert--warn" role="status"><p>You're offline. Reconnect to see and update orders.</p></div>}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={20} />
          <input type="search" inputMode="search" placeholder="Search order number, e.g. 8921" aria-label="Search orders by order number" value={term} onChange={(e) => setTerm(e.target.value)} />
        </label>
        <button type="button" className="icon-btn icon-btn--round" aria-label="Refresh orders" onClick={list.reload} disabled={!online}><Icon name="refresh" size={20} /></button>
      </div>

      <div className="chips chips--scroll" role="tablist" aria-label="Order status">
        {ORDER_FILTERS.map((f) => (
          <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={`chip${filter === f.key ? " is-active" : ""}`} onClick={() => setFilter(f.key)}>{f.label}</button>
        ))}
      </div>

      {list.status === "loading" && <SkeletonLoader variant="list" count={3} />}
      {list.status === "error" && <ErrorAlert error={list.error} onRetry={list.reload} />}
      {list.status === "ready" && list.items.length === 0 && (
        <EmptyState icon="bag" title="No orders here" text={search ? "No order matches that number." : "New customer orders will show up here."} />
      )}

      <ul className="order-list">
        {list.items.map((o) => {
          const next = NEXT_STEP[o.status];
          const canCancel = isAdmin && o.status === "pending_payment";
          return (
            <li key={o.id} className={`order-tile${o.isActive ? " order-tile--live" : ""}`}>
              <Link to={`/staff/orders/${o.id}`} className="order-tile__link" aria-label={`Order ${o.orderNumber} for ${o.customer?.fullName || "a customer"}, ${formatPeso(o.pricing.total)}`}>
                <div className="order-tile__top">
                  <p className="order-tile__when">
                    <strong>{o.customer?.fullName || "Customer"}</strong>
                    <span className="dot" aria-hidden="true" />
                    <StaffStatus status={o.status} />
                  </p>
                  <span className="pill">#{o.orderNumber}</span>
                </div>
                <div className="order-tile__info">
                  <p className="order-tile__items">{summarizeItems(o.items)}</p>
                  <p className="order-tile__sub">
                    {o.fulfillment === "pickup" ? `Pickup ${o.pickupTime === "ASAP" ? "ASAP" : o.pickupTime}` : "Delivery"} • {o.branchName} • {o.itemCount} {o.itemCount === 1 ? "item" : "items"}
                  </p>
                  <p className="order-tile__meta">
                    <strong>{formatPeso(o.pricing.total)}</strong>
                    <span className="dot" aria-hidden="true" />
                    <span className="order-tile__method">{PAYMENT_METHOD_LABELS[o.payment?.method] || o.payment?.method}</span>
                    <span className="order-tile__pts">{relativeDay(o.createdAt)}, {timeOf(o.createdAt)}</span>
                  </p>
                  {o.payment?.flag && <p className="staff-flag"><Icon name="alert" size={16} /> Payment amount does not match. Check before serving.</p>}
                </div>
              </Link>
              {(next || canCancel) && (
                <div className="order-tile__actions">
                  {canCancel && <button type="button" className="btn-pill btn-pill--soft" disabled={busyId === o.id || !online} onClick={() => move(o, "cancelled")}>Cancel</button>}
                  {next && <button type="button" className="btn-pill btn-pill--dark" disabled={busyId === o.id || !online} onClick={() => move(o, next.to)}>{busyId === o.id ? "Saving..." : next.label}</button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {list.hasMore && <button type="button" className="btn btn--ghost btn--block" onClick={list.loadMore} disabled={list.status === "more"}>{list.status === "more" ? "Loading..." : "Load more"}</button>}
    </main>
  );
}
