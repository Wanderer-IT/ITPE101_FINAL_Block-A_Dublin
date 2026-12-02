import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import pkg from "../../package.json";
import { userApi } from "../api/endpoints";
import BottomSheet from "../components/BottomSheet";
import ErrorAlert from "../components/ErrorAlert";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import { TextField } from "../components/Field";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkStatusContext";
import { useToast } from "../context/ToastContext";
import { fieldErrorsFrom, getErrorMessage } from "../utils/errors";

export default function Profile() {
  const { user, profile, refreshProfile, logout } = useAuth();
  const { online } = useNetwork();
  const { toast } = useToast();
  const [sheet, setSheet] = useState(null); // "info" | null
  const [form, setForm] = useState({ fullName: "", phone: "", address: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (online) refreshProfile().catch(() => {}); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const openInfo = () => { setForm({ fullName: user.fullName, phone: user.phone, address: user.address }); setErrors({}); setSheet("info"); };

  const saveInfo = async (e) => {
    e.preventDefault();
    const local = {};
    if (form.fullName.trim().length < 2) local.fullName = "Enter your full name";
    if (form.address.trim().length < 5) local.address = "Enter your address";
    if (Object.keys(local).length) return setErrors(local);
    setSaving(true);
    try { await userApi.update({ fullName: form.fullName.trim(), phone: form.phone, address: form.address.trim() }); await refreshProfile(); toast("Profile saved"); setSheet(null); }
    catch (err) { setErrors({ ...fieldErrorsFrom(err), form: getErrorMessage(err) }); } finally { setSaving(false); }
  };


  // ProtectedRoute sees "signed out on purpose" and sends the customer home (not to the login page).
  const signOut = async () => { await logout(); toast("You're logged out"); };

  const stats = profile?.stats;
  const perks = profile?.perks;
  const initial = user.fullName?.[0]?.toUpperCase() || "B";
  return (
    <main className="page page--screen">
      <AppHeader title="Profile" />

      <section className="profile-hero" aria-label="Your profile">
        <div className="profile-hero__avatar">
          <span className="avatar avatar--xl" aria-hidden="true">{initial}</span>
          <button type="button" className="profile-hero__edit" aria-label="Edit personal information" onClick={openInfo}><Icon name="pencil" size={18} /></button>
        </div>
        <h2>{user.fullName}</h2>
        <p className="profile-hero__email">{user.email}</p>
        <span className="tier-pill"><Icon name="medal" size={18} /> {user.tier}</span>
        {user.role === "admin" && <span className="badge badge--warn">Staff account</span>}
        <div className="stats stats--hero">
          <Link to="/orders"><strong>{stats?.orders ?? "-"}</strong><span>Orders</span></Link>
          <Link to="/favorites"><strong>{stats?.favorites ?? "-"}</strong><span>Favorites</span></Link>
        </div>
      </section>

      {perks && (
        <section className="perks-card" aria-labelledby="perks-title">
          <div className="section__head">
            <h2 id="perks-title" className="perks-card__title"><span className="star-disc"><Icon name="star" size={14} filled /></span> Brewgo Perks</h2>
            <span className="pill pill--lg">{perks.pointsBalance} pts</span>
          </div>
          <div className="perks-card__goal">
            <strong>{perks.nextFreeDrink.label}</strong>
            <strong>{perks.nextFreeDrink.current} / {perks.nextFreeDrink.target} pts</strong>
          </div>
          <div className="progress progress--thick" role="progressbar" aria-valuemin={0} aria-valuemax={perks.nextFreeDrink.target} aria-valuenow={Math.min(perks.nextFreeDrink.current, perks.nextFreeDrink.target)} aria-label={perks.nextFreeDrink.label}><span style={{ width: `${perks.nextFreeDrink.progressPercent}%` }} /></div>
          <p className="perks-card__msg">{perks.nextFreeDrink.message}</p>
          <div className="perks-card__actions">
            <Link to="/rewards" className="btn-pill btn-pill--brown btn-pill--grow"><Icon name="gift" size={20} /> Redeem Rewards</Link>
            <Link to="/rewards?history=1" className="btn-pill btn-pill--soft">History</Link>
          </div>
        </section>
      )}

      <section aria-labelledby="pref-title">
        <h2 id="pref-title" className="eyebrow">Preferences &amp; orders</h2>
        <ul className="settings-list">
          <li><button type="button" onClick={openInfo}><span className="settings-list__icon"><Icon name="idcard" size={22} /></span><span className="settings-list__text"><strong>Personal Information</strong><small>{user.fullName} • {user.phoneDisplay}</small></span><Icon name="chevron" size={18} /></button></li>
        </ul>
      </section>

      <footer className="profile-foot">
        <button type="button" className="signout" onClick={signOut}><Icon name="logout" size={20} /> Sign Out from Brewgo</button>
        <p>Need help? <Link to="/contact" className="link link--dark">Contact Us</Link></p>
        <p className="profile-foot__ver">Brewgo App v{pkg.version} • Made for coffee lovers</p>
      </footer>

      <BottomSheet open={sheet === "info"} onClose={() => setSheet(null)} title="Personal information">
        <form onSubmit={saveInfo} className="stack" noValidate>
          <TextField label="Full name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} error={errors.fullName} autoComplete="name" />
          <TextField label="Mobile number" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} error={errors.phone} autoComplete="tel" />
          <TextField as="textarea" rows={3} label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} error={errors.address} autoComplete="street-address" />
          {errors.form && !errors.phone && <ErrorAlert message={errors.form} />}
          <button type="submit" className="btn btn--primary btn--block" disabled={saving || !online}>{saving ? "Saving..." : "Save changes"}</button>
        </form>
      </BottomSheet>

    </main>
  );
}