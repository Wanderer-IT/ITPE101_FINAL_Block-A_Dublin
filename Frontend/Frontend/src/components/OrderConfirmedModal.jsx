import { useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";

export default function OrderConfirmedModal({ orderNumber, items = [], points = 0, pointsPaid = false, total, onClose, onLeave }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      previouslyFocused?.focus?.();
    };
  }, [onClose]);

  const count = items.reduce((s, i) => s + (i.quantity || 1), 0);
  const names = items.map((i) => i.name).join(", ");

  return (
    <div className="confirm-wrap">
      <div className="confirm-backdrop" aria-hidden="true" />
      <section className="confirm" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={panelRef}>
        <button type="button" className="confirm__close" aria-label="Close and go to home" onClick={onClose}><Icon name="close" size={18} /></button>
        <div className="confirm__badge" aria-hidden="true">
          <Icon name="check" size={34} />
          <span className="confirm__badge-cup"><Icon name="cup" size={14} /></span>
        </div>
        <h2 id={titleId}>Order Confirmed!</h2>
        <p className="confirm__sub">Your brew is being prepared by our baristas.</p>

        <div className="confirm__id"><span>ORDER ID</span><strong>#{String(orderNumber).replace(/^#/, "")}</strong></div>
        {count > 0 && <p className="confirm__items"><Icon name="cup" size={16} /> {count} Item{count === 1 ? "" : "s"} ({names})</p>}
        {points > 0 && (
          <p className="confirm__points" role="status">
            <Icon name="leaf" size={16} />
            {pointsPaid ? `+${points} Brewgo Points earned` : `+${points} Brewgo Points to be earned upon payment`}
          </p>
        )}
        {total !== undefined && <p className="confirm__total"><span>Total</span><strong>{total}</strong></p>}

        <div className="confirm__actions">
          <Link to="/orders" replace className="confirm__cta" onClick={onLeave}><Icon name="bag" size={20} /> View Order</Link>
          <Link to="/" replace className="confirm__back" onClick={onLeave}>← Back to Home / Menu</Link>
        </div>
      </section>
    </div>
  );
}
