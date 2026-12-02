import { Link } from "react-router-dom";
import logo from "../assets/brewgo-logo.png";
import { useAuth } from "../context/AuthContext";

// Shared top bar for Orders, Profile and Rewards: logo, centered title and profile shortcut.
export default function AppHeader({ title }) {
  const { user } = useAuth();
  return (
    <header className="app-header">
      <Link to="/" className="app-header__logo" aria-label="Brewgo home">
        <img src={logo} alt="" width="84" height="22" decoding="async" />
      </Link>
      <h1>{title}</h1>
      <div className="app-header__actions">
        <Link to="/profile" className="avatar avatar--sm" aria-label="Your profile">{user?.fullName?.[0]?.toUpperCase() || "B"}</Link>
      </div>
    </header>
  );
}