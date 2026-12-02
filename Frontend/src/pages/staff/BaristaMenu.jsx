import { useMemo, useState } from "react";
import { staffApi } from "../../api/endpoints";
import EmptyState from "../../components/EmptyState";
import ErrorAlert from "../../components/ErrorAlert";
import Icon from "../../components/Icon";
import SkeletonLoader from "../../components/SkeletonLoader";
import StaffHeader from "../../components/StaffHeader";
import { useNetwork } from "../../context/NetworkStatusContext";
import { useToast } from "../../context/ToastContext";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/errors";
import { CATEGORY_LABELS, formatPeso } from "../../utils/format";
import { AVAILABILITY, availabilityMeta, availabilityOf, stockForAvailability } from "../../utils/staff";

const CATEGORY_TABS = [{ key: "all", label: "All" }, ...Object.entries(CATEGORY_LABELS).map(([key, label]) => ({ key, label }))];

export default function BaristaMenu() {
  const { online } = useNetwork();
  const { toast } = useToast();
  const { data: products, loading, error, reload, setData } = useFetch((signal) => staffApi.products({ limit: 50, sort: "name" }, signal), [], { enabled: online });
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("all");
  const [busyId, setBusyId] = useState(null);

  const shown = useMemo(() => {
    const q = term.trim().toLowerCase();
    return (products || []).filter((p) => (category === "all" || p.category === category) && (!q || p.name.toLowerCase().includes(q)));
  }, [products, term, category]);

  const setAvailability = async (p, key) => {
    if (availabilityOf(p) === key) return;
    const meta = availabilityMeta(key);
    setBusyId(p.id);
    try {
      const { data } = await staffApi.patchProduct(p.id, { stock: stockForAvailability(key, p.stock), stockReason: `Marked ${meta.label} by barista` });
      setData((list) => list.map((item) => (item.id === p.id ? { ...item, ...data } : item)));
      toast(`${p.name} is now ${meta.label.toLowerCase()}`);
    } catch (e) {
      // 403 means the API itself does not let this account edit products (the check lives on the server, not in this app).
      toast(e.status === 403 ? "This account is not allowed to change products yet. Ask an admin." : getErrorMessage(e), e.status === 409 ? "warn" : "bad");
      if (e.status === 409) reload();
    } finally { setBusyId(null); }
  };

  return (
    <main className="page page--screen">
      <StaffHeader title="Menu" />
      {!online && <div className="alert alert--warn" role="status"><p>You're offline. Reconnect to update the menu.</p></div>}

      <label className="search">
        <Icon name="search" size={20} />
        <input type="search" placeholder="Search drinks and pastries" aria-label="Search the menu" value={term} onChange={(e) => setTerm(e.target.value)} />
      </label>

      <div className="chips chips--scroll" role="tablist" aria-label="Menu category">
        {CATEGORY_TABS.map((c) => (
          <button key={c.key} type="button" role="tab" aria-selected={category === c.key} className={`chip${category === c.key ? " is-active" : ""}`} onClick={() => setCategory(c.key)}>{c.label}</button>
        ))}
      </div>

      {loading && !products && <SkeletonLoader variant="list" count={4} />}
      {error && !products && <ErrorAlert error={error} onRetry={reload} />}
      {products && shown.length === 0 && <EmptyState icon="cup" title="No products found" />}

      <ul className="plain-list staff-products">
        {shown.map((p) => {
          const current = availabilityOf(p);
          const meta = availabilityMeta(current);
          return (
            <li key={p.id} className="card barista-item">
              <div className="barista-item__top">
                <div>
                  <strong>{p.name}</strong>
                  <p className="muted">{CATEGORY_LABELS[p.category] || p.category} • {formatPeso(p.price)}</p>
                </div>
                <p><span className={`badge badge--${meta.tone}`}>{meta.label}</span> {p.isActive === false && <span className="badge badge--light">Hidden</span>}</p>
              </div>
              <div className="chips chips--even" role="group" aria-label={`Availability of ${p.name}`}>
                {AVAILABILITY.map((a) => (
                  <button key={a.key} type="button" className={`chip${current === a.key ? " is-active" : ""}`} aria-pressed={current === a.key} disabled={!online || busyId === p.id} onClick={() => setAvailability(p, a.key)}>{a.label}</button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
