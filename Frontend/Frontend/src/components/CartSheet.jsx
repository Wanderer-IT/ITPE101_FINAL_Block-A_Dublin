import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { formatPeso } from "../utils/format";
import Icon from "./Icon";
import QuantityStepper from "./QuantityStepper";

// "ON CART" popup. It floats over whatever page the customer is on (usually the menu) instead of being its own page.
export default function CartSheet() {
  const { cart, cartOpen, closeCart, loading, stale, refresh, setQuantity, removeItem } = useCart();
  const { online } = useNetwork();
  const navigate = useNavigate();
  const titleId = useId();
  const panelRef = useRef(null);
  const [editing, setEditing] = useState(false);

  // Fresh server data every time the popup opens (the saved copy is only a fallback).
  useEffect(() => {
    if (!cartOpen) return undefined;
    setEditing(false);
    const controller = new AbortController();
    refresh("pickup", controller.signal).catch(() => {});
    return () => controller.abort();
  }, [cartOpen, refresh]);

  useEffect(() => {
    if (!cartOpen) return undefined;
    const previouslyFocused = document.activeElement;
    const onKey = (e) => { if (e.key === "Escape") closeCart(); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("no-scroll");
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("no-scroll");
      previouslyFocused?.focus?.();
    };
  }, [cartOpen, closeCart]);

  if (!cartOpen) return null;

  const empty = cart.items.length === 0;
  const isTemp = (item) => String(item.itemId).startsWith("tmp-");
  const proceed = () => { closeCart(); navigate("/checkout"); };

  return (
    <div className="sheet-wrap sheet-wrap--soft">
      <button type="button" className="sheet-backdrop" aria-label="Close cart" onClick={closeCart} />
      <section className="cart-sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={panelRef}>
        <span className="cart-sheet__handle" aria-hidden="true" />
        <header className="cart-sheet__head">
          <h2 id={titleId}>On cart</h2>
          <div className="cart-sheet__head-actions">
            {!empty && <button type="button" className="cart-sheet__edit" aria-pressed={editing} onClick={() => setEditing((v) => !v)}>{editing ? "Done" : "Edit"}</button>}
            <button type="button" className="cart-sheet__collapse" aria-label="Close cart" onClick={closeCart}><Icon name="chevron" size={18} className="rot-90" /></button>
          </div>
        </header>

        {stale && <p className="cart-sheet__note" role="status"><Icon name="cloudOff" size={16} /> Showing your saved cart. Prices update when you're back online.</p>}

        {loading && empty && <p className="cart-sheet__empty" role="status">Loading your cart...</p>}
        {!loading && empty && (
          <div className="cart-sheet__empty">
            <Icon name="bag" size={32} />
            <strong>Your cart is empty</strong>
            <span>Add a drink or a pastry to get started.</span>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { closeCart(); navigate("/"); }}>Browse the menu</button>
          </div>
        )}

        {!empty && (
          <>
            <ul className="cart-sheet__list">
              {cart.items.map((item) => (
                <li key={item.itemId} className="cart-row">
                  <div className="cart-row__main">
                    <span className="cart-row__qty">{item.quantity}×</span>
                    <div className="cart-row__text">
                      <strong>{item.name}</strong>
                      {item.optionLabels?.length > 0 && <small>{item.optionLabels.join(" • ")}</small>}
                      {item.note && <small>Note: {item.note}</small>}
                      {item.issues?.map((issue) => <small key={issue.code} className="field__error" role="alert">{issue.message}</small>)}
                    </div>
                    <span className="cart-row__price">{formatPeso(item.lineTotal)}</span>
                  </div>
                  {editing && (
                    <div className="cart-row__edit">
                      <QuantityStepper value={item.quantity} label={`${item.name} quantity`} disabled={isTemp(item) || !online} onChange={(q) => setQuantity(item.itemId, q).catch(() => {})} />
                      <button type="button" className="icon-btn cart-row__remove" aria-label={`Remove ${item.name}`} disabled={isTemp(item) || !online} onClick={() => removeItem(item.itemId).catch(() => {})}><Icon name="trash" size={20} /></button>
                    </div>
                  )}
                </li>
              ))}
            </ul>

            <div className="cart-sheet__total">
              <span>Total ({cart.itemCount} item{cart.itemCount === 1 ? "" : "s"})</span>
              <strong>{formatPeso(cart.pricing.total)}</strong>
            </div>
            {!online && <small className="cart-sheet__note">Reconnect to check out.</small>}
            <button type="button" className="cart-sheet__cta" disabled={!online || cart.hasIssues || stale} onClick={proceed}>
              <Icon name="bag" size={20} /> Proceed Check Out
            </button>
          </>
        )}
      </section>
    </div>
  );
}
