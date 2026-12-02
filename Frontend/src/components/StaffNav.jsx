import { Link, NavLink } from "react-router-dom";
import logo from "../assets/brewgo-logo.png";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";

const linkClass = ({ isActive }) => `bottom-nav__link${isActive ? " is-active" : ""}`;

// Same bottom bar (phones) / left sidebar (desktop) as the customer app, with the staff destinations.
export default function StaffNav() {
  const { isAdmin } = useAuth();
  const items = [
    ...(isAdmin ? [{ to: "/staff/dashboard", label: "Dashboard", icon: "receipt" }] : []),
    { to: "/staff/orders", label: "Orders", icon: "bag" },
    ...(isAdmin ? [] : [{ to: "/staff/menu", label: "Menu", icon: "cup" }]),
    ...(isAdmin ? [{ to: "/staff/products", label: "Products", icon: "cup" }] : []),
    { to: "/staff/help", label: "Help", icon: "help" }, // page title is "Customer Help"; short label so the phone tab bar still fits
  ];
  return (
    <nav className="bottom-nav" aria-label="Staff">
      <Link to="/staff" className="bottom-nav__brand" aria-label="Brew Go staff home">
        <img src={logo} alt="" width="120" height="31" decoding="async" />
      </Link>
      <ul>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} className={linkClass}>
              <Icon name={item.icon} size={22} />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
