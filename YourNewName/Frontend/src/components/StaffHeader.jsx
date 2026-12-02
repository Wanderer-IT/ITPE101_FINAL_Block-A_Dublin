import { Link, useNavigate } from "react-router-dom";
import logo from "../assets/brewgo-logo.png";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";

// Top bar for the staff screens: logo, page title, who is signed in and a log out button.
export default function StaffHeader({ title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const signOut = async () => { await logout(); navigate("/login", { replace: true }); };
  return (
    <header className="app-header">
      <Link to="/staff" className="app-header__logo" aria-label="Brew Go staff home">
        <img src={logo} alt="" width="84" height="22" decoding="async" />
      </Link>
      <h1>{title}</h1>
      <div className="app-header__actions staff-header__actions">
        <span className="pill staff-role">{user?.role === "admin" ? "Admin" : "Barista"}</span>
        <button type="button" className="icon-btn" aria-label="Log out" onClick={signOut}><Icon name="logout" size={22} /></button>
      </div>
    </header>
  );
}
