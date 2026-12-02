import { useMemo, useState } from "react";
import { staffApi } from "../../api/endpoints";
import BottomSheet from "../../components/BottomSheet";
import EmptyState from "../../components/EmptyState";
import ErrorAlert from "../../components/ErrorAlert";
import { TextField } from "../../components/Field";
import Icon from "../../components/Icon";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffHeader from "../../components/StaffHeader";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useToast } from "../../context/ToastContext";
import { useFetch } from "../../hooks/useFetch";
import { fieldErrorsFrom, getErrorMessage } from "../../utils/errors";
import { CATEGORY_LABELS, formatPeso } from "../../utils/format";

// Admin: keep the menu honest. Turn items off when they run out and correct stock counts.
export default function AdminProducts() {
  const { online } = useNetwork();
  const { toast } = useToast();
  const { data: products, loading, error, reload, setData } = useFetch((signal) => staffApi.products({ limit: 50, sort: "name" }, signal), [], { enabled: online });
  const [term, setTerm] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null); // the product whose stock is being corrected
  const [stock, setStock] = useState("");
  const [reason, setReason] = useState("Recount");
  const [fieldErrors, setFieldErrors] = useState({});

  const shown = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (products || []).filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.includes(q));
  }, [products, term]);

  const replace = (updated) => setData((list) => list.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));

  const toggle = async (p) => {
    setBusyId(p.id);
    try {
      const { data } = await staffApi.patchProduct(p.id, { available: !p.isActive });
      replace(data);
      toast(`${p.name} is now ${data.isActive ? "on the menu" : "hidden from customers"}`);
    } catch (e) { toast(getErrorMessage(e), "bad"); } finally { setBusyId(null); }
  };

  const openStock = (p) => { setEditing(p); setStock(String(p.stock ?? 0)); setReason("Recount"); setFieldErrors({}); };

  const saveStock = async () => {
    const n = Number(stock);
    if (stock === "" || !Number.isInteger(n) || n < 0 || n > 10000) { setFieldErrors({ stock: "Enter a whole number from 0 to 10000" }); return; }
    if (reason.trim().length < 3) { setFieldErrors({ stockReason: "Give a short reason (3 letters or more)" }); return; }
    setBusyId(editing.id);
    try {
      const { data } = await staffApi.patchProduct(editing.id, { stock: n, stockReason: reason.trim() });
      replace(data);
      toast(`${editing.name} stock is now ${data.stock}`);
      setEditing(null);
    } catch (e) {
      setFieldErrors(fieldErrorsFrom(e));
      toast(getErrorMessage(e), "bad");
    } finally { setBusyId(null); }
  };

  return (
    <main className="page page--screen">
      <StaffHeader title="Products" />
      {!online && <div className="alert alert--warn" role="status"><p>You're offline. Reconnect to manage products.</p></div>}

      <label className="search">
        <Icon name="search" size={20} />
        <input type="search" placeholder="Search products" aria-label="Search products" value={term} onChange={(e) => setTerm(e.target.value)} />
      </label>

      {loading && !products && <SkeletonLoader variant="list" count={4} />}
      {error && !products && <ErrorAlert error={error} onRetry={reload} />}
      {products && shown.length === 0 && <EmptyState icon="cup" title="No products found" />}

      <ul className="plain-list staff-products">
        {shown.map((p) => (
          <li key={p.id} className="card staff-product">
            <div className="staff-product__info">
              <strong>{p.name}</strong>
              <p className="muted">{CATEGORY_LABELS[p.category] || p.category} • {formatPeso(p.price)}</p>
              <p><span className={`badge badge--${p.stock === 0 ? "bad" : p.stock <= 5 ? "warn" : "ok"}`}>{p.stock} in stock</span> {!p.isActive && <span className="badge badge--light">Hidden</span>}</p>
            </div>
            <div className="staff-product__actions">
              <button type="button" className="btn btn--small btn--ghost" disabled={!online || busyId === p.id} onClick={() => openStock(p)}>Set stock</button>
              <button type="button" className={`btn btn--small ${p.isActive ? "btn--ghost" : "btn--primary"}`} disabled={!online || busyId === p.id} onClick={() => toggle(p)}>{p.isActive ? "Hide" : "Show"}</button>
            </div>
          </li>
        ))}
      </ul>

      <BottomSheet open={Boolean(editing)} onClose={() => setEditing(null)} title={editing ? `Stock: ${editing.name}` : "Stock"}>
        <div className="stack">
          <TextField label="Units in stock" type="number" inputMode="numeric" min="0" max="10000" value={stock} onChange={(e) => setStock(e.target.value)} error={fieldErrors.stock} />
          <TextField label="Reason (saved in the stock history)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} error={fieldErrors.stockReason} />
          <button type="button" className="btn btn--primary btn--block" onClick={saveStock} disabled={busyId === editing?.id}>{busyId === editing?.id ? "Saving..." : "Save stock"}</button>
          <button type="button" className="btn btn--ghost btn--block" onClick={() => setEditing(null)}>Cancel</button>
        </div>
      </BottomSheet>
    </main>
  );
}
