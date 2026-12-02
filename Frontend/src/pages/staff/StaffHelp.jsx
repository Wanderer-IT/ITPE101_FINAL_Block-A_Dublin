import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { staffApi } from "../../api/endpoints";
import EmptyState from "../../components/EmptyState";
import ErrorAlert from "../../components/ErrorAlert";
import Icon from "../../components/Icon";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffHeader from "../../components/StaffHeader";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useToast } from "../../context/ToastContext";
import { useDebounce } from "../../hooks/useDebounce";
import { usePagedList } from "../../hooks/usePagedList";
import { getErrorMessage } from "../../utils/errors";
import { relativeDay } from "../../utils/format";
import { HELP_CHANNEL_LABELS, HELP_FILTERS } from "../../utils/staff";

const timeOf = (iso) => new Date(iso).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });

// Customer Help: every message a customer sent from the Contact page, newest first.
// Staff reply from their own email, then mark the request resolved here.
export default function StaffHelp() {
  const { online } = useNetwork();
  const { toast } = useToast();
  const [filter, setFilter] = useState("open");
  const [term, setTerm] = useState("");
  const search = useDebounce(term.trim(), 350);
  const [busyId, setBusyId] = useState(null);

  const params = HELP_FILTERS.find((f) => f.key === filter).params;
  const list = usePagedList(
    (page, signal) => staffApi.helpRequests({ ...params, search: search || undefined, page, limit: 10 }, signal),
    `${filter}|${search}`,
    { enabled: online }
  );

  // New messages can arrive while staff are on this page: look again every 20 seconds.
  useEffect(() => {
    if (!online) return undefined;
    const timer = setInterval(() => list.reload(), 20000);
    return () => clearInterval(timer);
  }, [online, filter, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = list.meta ? { open: list.meta.open, closed: list.meta.closed } : null;

  const toggle = async (req) => {
    const to = req.status === "open" ? "closed" : "open";
    setBusyId(req.id);
    try {
      await staffApi.setHelpStatus(req.id, to);
      toast(to === "closed" ? `${req.ticketId} marked as resolved` : `${req.ticketId} reopened`);
      list.reload();
    } catch (e) {
      toast(getErrorMessage(e), "bad");
    } finally { setBusyId(null); }
  };

  return (
    <main className="page page--screen orders-page">
      <StaffHeader title="Customer Help" />

      {!online && <div className="alert alert--warn" role="status"><p>You're offline. Reconnect to see customer messages.</p></div>}

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={20} />
          <input type="search" inputMode="search" placeholder="Search ticket, name, email or message" aria-label="Search customer help requests" value={term} onChange={(e) => setTerm(e.target.value)} />
        </label>
        <button type="button" className="icon-btn icon-btn--round" aria-label="Refresh help requests" onClick={list.reload} disabled={!online}><Icon name="refresh" size={20} /></button>
      </div>

      <div className="chips chips--scroll" role="tablist" aria-label="Help request status">
        {HELP_FILTERS.map((f) => (
          <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={`chip${filter === f.key ? " is-active" : ""}`} onClick={() => setFilter(f.key)}>
            {f.label}{counts && f.key !== "all" ? ` (${counts[f.key]})` : ""}
          </button>
        ))}
      </div>

      {list.status === "loading" && <SkeletonLoader variant="list" count={3} />}
      {list.status === "error" && <ErrorAlert error={list.error} onRetry={list.reload} />}
      {list.status === "ready" && list.items.length === 0 && (
        <EmptyState icon="chat" title={filter === "open" && !search ? "All caught up" : "No help requests here"} text={search ? "Nothing matches that search." : filter === "open" ? "New customer messages will show up here." : "Nothing to show yet."} />
      )}

      <ul className="order-list">
        {list.items.map((h) => (
          <li key={h.id} className={`order-tile${h.status === "open" ? " order-tile--live" : ""}`}>
            <div className="order-tile__top">
              <p className="order-tile__when">
                <strong>{h.name}</strong>
                <span className="dot" aria-hidden="true" />
                <span className={`badge badge--${h.status === "open" ? "warn" : "ok"}`}>{h.status === "open" ? "Open" : "Resolved"}</span>
              </p>
              <span className="pill">{h.ticketId}</span>
            </div>
            <div className="order-tile__info">
              <p className="help-tile__message">{h.message}</p>
              <p className="order-tile__sub">
                Prefers {HELP_CHANNEL_LABELS[h.channel] || h.channel}
                {h.orderNumber && <> • About order <Link to={`/staff/orders/${h.orderId}`} className="link">#{h.orderNumber}</Link></>}
              </p>
              <p className="order-tile__sub"><a href={`mailto:${h.email}`} className="link">{h.email}</a></p>
              <p className="order-tile__pts">{relativeDay(h.createdAt)}, {timeOf(h.createdAt)}</p>
            </div>
            <div className="order-tile__actions">
              <a className="btn-pill btn-pill--soft" href={`mailto:${h.email}?subject=${encodeURIComponent(`Re: Your Brew Go message (${h.ticketId})`)}`}>Reply</a>
              <button type="button" className={`btn-pill ${h.status === "open" ? "btn-pill--dark" : "btn-pill--soft"}`} disabled={busyId === h.id || !online} onClick={() => toggle(h)}>
                {busyId === h.id ? "Saving..." : h.status === "open" ? "Mark resolved" : "Reopen"}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {list.hasMore && <button type="button" className="btn btn--ghost btn--block" onClick={list.loadMore} disabled={list.status === "more"}>{list.status === "more" ? "Loading..." : "Load more"}</button>}
    </main>
  );
}
