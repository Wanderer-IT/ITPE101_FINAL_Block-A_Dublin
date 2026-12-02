import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { assetUrl } from "../api/client";
import { ordersApi } from "../api/endpoints";
import AppHeader from "../components/AppHeader";
import EmptyState from "../components/EmptyState";
import ErrorAlert from "../components/ErrorAlert";
import Icon from "../components/Icon";
import SkeletonLoader from "../components/SkeletonLoader";
import StatusBadge from "../components/StatusBadge";
import { useCart } from "../context/CartContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { useToast } from "../context/ToastContext";
import { usePagedList } from "../hooks/usePagedList";
import { getErrorMessage } from "../utils/errors";
import { formatPeso, relativeDay } from "../utils/format";

function summarizeItems(items) {
  const byName = new Map();
  for (const i of items) byName.set(i.name, (byName.get(i.name) || 0) + i.quantity);
  const ranked = [...byName].sort((a, b) => b[1] - a[1]); // stable: ties keep their original order
  const shown = ranked.slice(0, 2).map(([name, qty]) => (qty > 1 ? `${name} x${qty}` : name)).join(", ");
  return ranked.length > 2 ? `${shown} +${ranked.length - 2} more` : shown;
}

function dayLabel(iso) {
  const day = relativeDay(iso);
  if (day !== "Today" && day !== "Yesterday") return day;
  return `${day}, ${new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}`;
}

const METHOD_LABELS = { cash: "Pay at counter", card: "Card", maya: "Maya", gcash: "GCash", ewallet: "E-wallet" };

export default function Orders() {
  const { online } = useNetwork();
  const { refresh } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [brokenImages, setBrokenImages] = useState(() => new Set()); // orders whose saved photo no longer loads

  // All orders, newest first (no status filter), loaded 10 at a time.
  const list = usePagedList((page, signal) => ordersApi.list({ page, limit: 10 }, signal), "all", { enabled: online });

  // Live orders change: while one is on screen, look again every 15 seconds (cleanup stops the timer).
  const hasLive = list.items.some((o) => o.isActive);
  useEffect(() => {
    if (!hasLive || !online) return undefined;
    const timer = setInterval(() => list.reload(), 15000);
    return () => clearInterval(timer);
  }, [hasLive, online]); // eslint-disable-line react-hooks/exhaustive-deps

  const reorder = async (order) => {
    setBusyId(order.id);
    try {
      const { data } = await ordersApi.reorder(order.id);
      await refresh().catch(() => {});
      if (data.skipped.length) toast(`Added to cart. ${data.skipped.length} item(s) are unavailable right now.`, "warn");
      navigate("/cart"); // straight to the cart (it opens over the menu)
    } catch (e) { toast(getErrorMessage(e), "bad"); } finally { setBusyId(null); }
  };

  return (
    <main className="page page--screen orders-page">
      <AppHeader title="Order History" />

      {!online && <div className="alert alert--warn" role="status"><p>Your orders need an internet connection. Reconnect to see the latest.</p></div>}

      {list.status === "loading" && <SkeletonLoader variant="list" count={2} />}
      {list.status === "error" && <ErrorAlert error={list.error} onRetry={list.reload} />}
      {list.status === "ready" && list.items.length === 0 && (
        <EmptyState icon="bag" title="No orders yet" text="Your orders will show up here." action={<Link to="/products" className="btn btn--primary">Order something</Link>} />
      )}

      <ul className="order-list">
        {list.items.map((o) => {
          const first = o.items[0];
          const method = METHOD_LABELS[o.payment?.method] || o.paymentMethod;
          return (
            <li key={o.id} className={`order-tile${o.isActive ? " order-tile--live" : ""}`}>
              <Link to={`/orders/${o.id}`} className="order-tile__link" aria-label={`Order ${o.orderNumber}, ${formatPeso(o.pricing.total)}`}>
                <div className="order-tile__top">
                  <p className="order-tile__when">
                    <strong>{o.isActive ? "Live order" : dayLabel(o.createdAt)}</strong>
                    <span className="dot" aria-hidden="true" />
                    {o.isActive ? <StatusBadge status={o.status} /> : <span className="order-tile__status">{o.status === "completed" ? "Completed" : "Cancelled"}</span>}
                  </p>
                  <span className="pill">#{o.orderNumber}</span>
                </div>
                <div className="order-tile__body">
                  <div className="order-tile__thumb" aria-hidden="true">{first?.imageUrl && !brokenImages.has(o.id) ? <img src={assetUrl(first.imageUrl)} alt="" width="64" height="64" loading="lazy" decoding="async" crossOrigin="anonymous" onError={() => setBrokenImages((s) => new Set(s).add(o.id))} /> : <Icon name="cup" size={26} />}</div>
                  <div className="order-tile__info">
                    <p className="order-tile__items">{summarizeItems(o.items)}</p>
                    <p className="order-tile__sub">{o.branchName} • {o.itemCount} {o.itemCount === 1 ? "item" : "items"}</p>
                    <p className="order-tile__meta">
                      <strong>{formatPeso(o.pricing.total)}</strong>
                      {method && <><span className="dot" aria-hidden="true" /><span className="order-tile__method">{method}</span></>}
                      {o.pointsEarned > 0 && <span className="order-tile__pts">+{o.pointsEarned} pts</span>}
                    </p>
                  </div>
                </div>
              </Link>
              <div className="order-tile__actions">
                {!o.isActive && o.status === "completed" && (
                  <button type="button" className="btn-pill btn-pill--dark" disabled={busyId === o.id || !online} onClick={() => reorder(o)}>{busyId === o.id ? "Adding..." : "Re Order"}</button>
                )}
                {o.status === "pending_payment" && <Link to={`/orders/${o.id}`} className="btn-pill btn-pill--dark">Finish payment</Link>}
                {o.isActive && o.status !== "pending_payment" && <button type="button" className="btn-pill btn-pill--dark" onClick={() => navigate(`/orders/${o.id}`)}>View order</button>}
              </div>
            </li>
          );
        })}
      </ul>
      {list.hasMore && <button type="button" className="btn btn--ghost btn--block" onClick={list.loadMore} disabled={list.status === "more"}>{list.status === "more" ? "Loading..." : "Load more"}</button>}

      <aside className="help-banner">
        <p><Icon name="help" size={16} /> Need help with an order?</p>
        <Link to="/contact">Contact Barista</Link>
      </aside>

    </main>
  );
}