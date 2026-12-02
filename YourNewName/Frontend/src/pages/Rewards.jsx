import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { assetUrl } from "../api/client";
import { rewardsApi } from "../api/endpoints";
import AppHeader from "../components/AppHeader";
import BottomSheet from "../components/BottomSheet";
import ErrorAlert from "../components/ErrorAlert";
import Icon from "../components/Icon";
import SkeletonLoader from "../components/SkeletonLoader";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { useToast } from "../context/ToastContext";
import { useFetch } from "../hooks/useFetch";
import { usePagedList } from "../hooks/usePagedList";
import { getErrorMessage } from "../utils/errors";
import { formatDateTime } from "../utils/format";

const MS_DAY = 86400000;
const weekday = (daysAgo) => new Date(Date.now() - daysAgo * MS_DAY).toLocaleDateString("en-US", { weekday: "short" });

// Label for each streak circle: past days show the weekday, the current day says "Today", future days say "Day N".
function streakDays(streak) {
  const done = Math.min(streak.completed, streak.target);
  const todayIndex = streak.checkedInToday ? done - 1 : done;
  return Array.from({ length: streak.target }, (_, i) => {
    const isDone = i < done;
    const isToday = i === todayIndex;
    return { i, isDone, isToday, label: isToday ? "Today" : isDone ? weekday(todayIndex - i) : `Day ${i + 1}` };
  });
}

export default function Rewards() {
  const { user, refreshProfile } = useAuth();
  const { online } = useNetwork();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const summary = useFetch((s) => rewardsApi.summary(s), [], { enabled: online });
  const catalog = useFetch((s) => rewardsApi.catalog(s), [], { enabled: online });
  const coupons = useFetch((s) => rewardsApi.coupons({ status: "active" }, s), [], { enabled: online });
  const [historyOpen, setHistoryOpen] = useState(params.get("history") === "1");
  const history = usePagedList((page, signal) => rewardsApi.history({ page, limit: 8 }, signal), "history", { enabled: historyOpen && online });
  const [busy, setBusy] = useState(null);

  const reloadAll = () => { summary.reload(); catalog.reload(); coupons.reload(); refreshProfile().catch(() => {}); };

  const checkIn = async () => {
    setBusy("checkin");
    try {
      const { data } = await rewardsApi.checkIn();
      toast(data.rewardAwarded ? `Streak complete! +${data.rewardAwarded} pts` : "Checked in. See you tomorrow!");
      reloadAll();
    } catch (e) { toast(getErrorMessage(e), e.code === "ALREADY_CHECKED_IN" ? "warn" : "bad"); } finally { setBusy(null); }
  };

  const redeem = async (reward) => {
    setBusy(reward.id);
    try {
      const { data } = await rewardsApi.redeem(reward.id);
      toast(`${reward.title} ready. Code ${data.coupon.code}`);
      reloadAll();
    } catch (e) { toast(e.code === "INSUFFICIENT_POINTS" ? e.message : getErrorMessage(e), "bad"); } finally { setBusy(null); }
  };

  const s = summary.data;
  const away = s ? Math.max(s.nextFreeDrink.target - s.nextFreeDrink.current, 0) : 0;
  return (
    <main className="page page--screen page--peach">
      <AppHeader title="Rewards" />
      {!online && <div className="alert alert--warn" role="status"><p>Rewards need an internet connection.</p></div>}
      {summary.loading && <SkeletonLoader variant="detail" />}
      {summary.error && <ErrorAlert error={summary.error} onRetry={summary.reload} />}

      {s && (
        <>
          <section className="points-hero" aria-label="Your points">
            <div className="points-hero__top">
              <span className="tier-chip"><Icon name="star" size={16} filled /> {s.tier}</span>
              <span className="points-hero__name">{user?.fullName}</span>
            </div>
            <p className="points-hero__big">{s.pointsBalance} <small>pts</small></p>
            <p className="points-hero__sub">Available balance to redeem in-store &amp; online</p>
            <div className="points-hero__goal">
              <div className="progress progress--glass" role="progressbar" aria-valuemin={0} aria-valuemax={s.nextFreeDrink.target} aria-valuenow={Math.min(s.nextFreeDrink.current, s.nextFreeDrink.target)} aria-label={s.nextFreeDrink.label}>
                <span style={{ width: `${s.nextFreeDrink.progressPercent}%` }} />
              </div>
              <p><Icon name="bolt" size={16} /><span>{away > 0 ? <>Only <strong>{away} pts</strong> away from your next reward!</> : s.nextFreeDrink.message}</span></p>
            </div>
            <button type="button" className="btn-pill btn-pill--glass" onClick={() => setHistoryOpen(true)}><Icon name="receipt" size={20} /> Redeem History</button>
          </section>

          <section aria-labelledby="streak-title" className="block">
            <div className="block__head">
              <span className="round-icon"><Icon name="flame" size={22} /></span>
              <div className="block__titles">
                <h2 id="streak-title">Daily Brew Streak</h2>
                <p className="muted">{s.streak.completed} of {s.streak.target} daily visits completed</p>
              </div>
              <span className="pill pill--soft">+{s.streak.rewardPoints} pts reward</span>
            </div>
            <ol className="streak-row" aria-label="Streak days">
              {streakDays(s.streak).map((d) => (
                <li key={d.i} className={`${d.isDone ? "is-done" : ""}${d.isToday ? " is-today" : ""}`}>
                  <span className="streak-dot">{d.isDone ? <Icon name="check" size={20} /> : d.i === s.streak.target - 1 ? <Icon name="gift" size={22} /> : d.i + 1}{d.isToday && <i className="streak-dot__flag" aria-hidden="true" />}</span>
                  <small>{d.label}</small>
                </li>
              ))}
            </ol>
            {!s.streak.checkedInToday && (
              <button type="button" className="btn-pill btn-pill--brown btn-pill--block" disabled={busy === "checkin" || !online} onClick={checkIn}>{busy === "checkin" ? "Checking in..." : "Check in today"}</button>
            )}
          </section>

          <section aria-labelledby="missions-title" className="block">
            <div className="block__head block__head--between">
              <h2 id="missions-title" className="block__title"><Icon name="star" size={24} filled /> Bonus Missions</h2>
              <span className="block__aside">This Week</span>
            </div>
            <ul className="tile-list">
              {s.missions.filter((m) => !/morning/i.test(`${m.key} ${m.title}`)).map((m) => (
                <li key={m.key} className="tile">
                  <span className="round-icon round-icon--lg"><Icon name="leaf" size={24} /></span>
                  <div className="tile__text"><strong>{m.title}</strong><p className="muted">{m.description}</p></div>
                  {m.completed ? <span className="pill pill--ok">Done</span> : <span className="pill pill--soft">+{m.rewardPoints} pts</span>}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {coupons.data?.length > 0 && (
        <section aria-labelledby="mycoupons-title" className="block">
          <h2 id="mycoupons-title" className="block__title">My coupons</h2>
          <ul className="tile-list">
            {coupons.data.map((c) => (
              <li key={c.id} className="tile"><div className="tile__text"><strong>{c.title}</strong><p className="muted">Code {c.code} · until {new Date(c.expiresAt).toLocaleDateString("en-PH")}</p></div><span className="pill pill--ok">Ready</span></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="redeem-title" className="block">
        <div>
          <h2 id="redeem-title" className="block__title">Redeem Rewards</h2>
          <p className="muted">Choose your treat using your {s?.pointsBalance ?? user?.pointsBalance ?? 0} points</p>
        </div>
        {catalog.loading && <SkeletonLoader variant="list" count={3} />}
        <ul className="tile-list">
          {catalog.data?.map((r) => (
            <li key={r.id} className="tile tile--reward">
              <div className="reward-thumb" aria-hidden="true">{r.imageUrl ? <img src={assetUrl(r.imageUrl)} alt="" width="84" height="84" loading="lazy" decoding="async" crossOrigin="anonymous" /> : <Icon name="gift" size={26} />}</div>
              <div className="tile__text">
                <strong className="tile__title">{r.title}</strong>
                <p className="reward-cost"><b>{r.pointsCost} pts</b>{r.perk && <span className="muted"> • {r.perk}</span>}</p>
                {r.canRedeem ? <small className="reward-ready">Ready to claim</small> : <small className="muted">Need {r.pointsNeeded} more pts</small>}
              </div>
              <button type="button" className="btn-pill btn-pill--brown" disabled={!r.canRedeem || busy === r.id || !online} onClick={() => redeem(r)}>{busy === r.id ? "..." : "Claim"}</button>
            </li>
          ))}
        </ul>
      </section>

      <BottomSheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Points history">
        {history.status === "loading" && <SkeletonLoader variant="list" count={4} />}
        {history.status === "error" && <ErrorAlert error={history.error} onRetry={history.reload} />}
        <ul className="plain-list">
          {history.items.map((h) => (
            <li key={h.id} className="list-row">
              <div><strong>{h.description}</strong><p className="muted">{formatDateTime(h.createdAt)}</p></div>
              <span className={h.points > 0 ? "text-good" : "text-bad"}>{h.points > 0 ? `+${h.points}` : h.points} pts</span>
            </li>
          ))}
        </ul>
        {history.hasMore && <button type="button" className="btn btn--ghost btn--block" onClick={history.loadMore}>Load more</button>}
      </BottomSheet>
    </main>
  );
}