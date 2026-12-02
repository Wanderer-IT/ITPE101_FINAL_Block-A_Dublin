import { useEffect } from "react";
import { Link } from "react-router-dom";
import { staffApi } from "../../api/endpoints";
import ErrorAlert from "../../components/ErrorAlert";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffHeader from "../../components/StaffHeader";
import StaffStatus from "../../components/StaffStatus";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime, formatPeso } from "../../utils/format";

const ORDER_STATES = ["pending_payment", "preparing", "ready", "completed", "cancelled", "expired"];

export default function AdminDashboard() {
  const { online } = useNetwork();
  const { data, loading, error, reload } = useFetch((signal) => staffApi.dashboard(signal), [], { enabled: online });

  useEffect(() => {
    if (!online) return undefined;
    const timer = setInterval(reload, 30000);
    return () => clearInterval(timer);
  }, [online, reload]);

  // Orders paid before payments went straight to "preparing" still say "paid": count them as Preparing.
  const byStatus = { ...(data?.ordersByStatus || {}) };
  if (byStatus.paid) { byStatus.preparing = (byStatus.preparing || 0) + byStatus.paid; delete byStatus.paid; }

  return (
    <main className="page page--screen">
      <StaffHeader title="Dashboard" />
      {!online && <div className="alert alert--warn" role="status"><p>You're offline. Reconnect to see today's numbers.</p></div>}
      {loading && !data && <SkeletonLoader variant="list" count={3} />}
      {error && !data && <ErrorAlert error={error} onRetry={reload} />}

      {data && (
        <>
          <section className="stat-grid" aria-label="Sales summary">
            <div className="card stat"><span className="stat__label">Gross sales</span><strong className="stat__value">{formatPeso(data.grossSales)}</strong></div>
            <div className="card stat"><span className="stat__label">Paid orders</span><strong className="stat__value">{data.paidOrders}</strong></div>
            <div className="card stat"><span className="stat__label">Awaiting payment</span><strong className="stat__value">{data.pendingOrders}</strong></div>
            <div className="card stat"><span className="stat__label">All orders</span><strong className="stat__value">{data.totalOrders}</strong></div>
          </section>
          <p className="muted center">Updated {formatDateTime(data.generatedAt)}</p>

          <section className="card section" aria-labelledby="by-status">
            <h2 id="by-status" className="section__title">Orders by status</h2>
            <ul className="plain-list">
              {ORDER_STATES.filter((s) => byStatus[s]).map((s) => (
                <li key={s} className="list-row"><StaffStatus status={s} /><strong>{byStatus[s]}</strong></li>
              ))}
              {Object.keys(byStatus).length === 0 && <li className="muted">No orders yet.</li>}
            </ul>
            <Link to="/staff/orders" className="btn btn--ghost btn--block">Open customer orders</Link>
          </section>

          <section className="card section" aria-labelledby="low-stock">
            <h2 id="low-stock" className="section__title">Low stock (at or below {data.lowStockThreshold})</h2>
            {data.lowStock.length === 0 ? <p className="muted">Everything is well stocked.</p> : (
              <ul className="plain-list">
                {data.lowStock.map((p) => (
                  <li key={p.id} className="list-row"><div><strong>{p.name}</strong><p className="muted">{p.category}</p></div><span className={`badge badge--${p.stock === 0 ? "bad" : "warn"}`}>{p.stock} left</span></li>
                ))}
              </ul>
            )}
            <Link to="/staff/products" className="btn btn--ghost btn--block">Manage products</Link>
          </section>

          {data.flaggedPayments.length > 0 && (
            <section className="card section" aria-labelledby="flagged">
              <h2 id="flagged" className="section__title">Payments to check</h2>
              <p className="muted">The amount the provider reported did not match the order.</p>
              <ul className="plain-list">
                {data.flaggedPayments.map((f) => (
                  <li key={f.id} className="list-row"><Link className="link" to={`/staff/orders/${f.id}`}>{f.orderNumber}</Link><StaffStatus status={f.status} /></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
