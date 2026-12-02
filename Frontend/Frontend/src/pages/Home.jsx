import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { menuApi } from "../api/endpoints";
import CartButton from "../components/CartButton";
import EmptyState from "../components/EmptyState";
import ErrorAlert from "../components/ErrorAlert";
import Icon from "../components/Icon";
import ProductCard from "../components/ProductCard";
import SkeletonLoader from "../components/SkeletonLoader";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { useDebounce } from "../hooks/useDebounce";
import { usePagedList } from "../hooks/usePagedList";

const TABS = [{ key: "hot", label: "Hot" }, { key: "iced", label: "Iced" }, { key: "pastries", label: "Pastries" }];

// Dashboard = the menu. Customers search, pick Hot / Iced / Pastries and order right here with the + button.
export default function Home() {
  const { user } = useAuth();
  const { online } = useNetwork();
  const [params, setParams] = useSearchParams(); // the URL holds the filters, so Back and shared links work
  const category = TABS.some((t) => t.key === params.get("category")) ? params.get("category") : "hot";
  const search = params.get("search") || "";
  const [text, setText] = useState(search);
  const debounced = useDebounce(text, 350);

  const setParam = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  // Typing waits 350ms (debounce) before it touches the URL / API.
  useEffect(() => {
    if (debounced.trim() !== search) setParam({ search: debounced.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const list = usePagedList((page, signal) => menuApi.products({ category, search, page, limit: 8 }, signal), `${category}|${search}`);

  return (
    <main className="page dash">
      <header className="home-header">
        <div className="home-header__who">
          <span className="avatar" aria-hidden="true">{user ? user.fullName[0] : "B"}</span>
          <h1>{user ? `Hi! ${user.fullName.split(" ")[0]}` : "Hi there!"}</h1>
          <span className="home-header__label">Dashboard</span>
        </div>
        <div className="home-header__actions">
          {user ? <Link to="/rewards" className="points-chip" aria-label={`${user.pointsBalance} points. Open rewards`}>{user.pointsBalance} pts</Link> : <Link to="/login" className="btn btn--small btn--primary">Log in</Link>}
          <CartButton />
        </div>
      </header>

      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="home-search" className="sr-only">Search drinks</label>
        <Icon name="search" size={20} />
        <input id="home-search" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search drinks..." autoComplete="off" />
      </form>

      <Link to="/ai-assistant" className="card ai-banner">
        <Icon name="sparkle" size={26} />
        <div>
          <strong>Not sure what to order?</strong>
          <p className="muted">Tell our AI assistant what you're craving.</p>
        </div>
        <Icon name="chevron" size={20} />
      </Link>

      <div className="chips chips--even" role="group" aria-label="Category">
        {TABS.map((t) => (
          <button key={t.key} type="button" className={`chip${category === t.key ? " is-active" : ""}`} aria-pressed={category === t.key} onClick={() => setParam({ category: t.key })}>{t.label}</button>
        ))}
      </div>

      {list.status === "loading" && <SkeletonLoader variant="grid" count={4} />}
      {list.status === "error" && (
        <ErrorAlert error={list.error} message={!online && list.items.length === 0 ? "You're offline and the menu hasn't been saved on this device yet." : undefined} onRetry={list.reload} />
      )}
      {list.status !== "loading" && list.status !== "error" && list.items.length === 0 && (
        <EmptyState icon="search" title="Nothing matches" text="Try a different word or another category." action={search ? <button type="button" className="btn btn--ghost" onClick={() => { setText(""); setParam({ search: "" }); }}>Clear search</button> : null} />
      )}
      {list.items.length > 0 && (
        <>
          <div className="product-grid" aria-live="polite">{list.items.map((p) => <ProductCard key={p.id} product={p} showFavorite={false} />)}</div>
          {list.hasMore && <button type="button" className="btn btn--ghost btn--block" onClick={list.loadMore} disabled={list.status === "more"}>{list.status === "more" ? "Loading..." : "Load more"}</button>}
        </>
      )}
    </main>
  );
}
