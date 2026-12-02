import { Link, NavLink } from "react-router-dom";
import logo from "../assets/brewgo-logo.png";
import Icon from "./Icon";

const ITEMS = [
  { to: "/", label: "Menu", icon: "cup", end: true },
  { to: "/orders", label: "Orders", icon: "bag" },
  { to: "/rewards", label: "Rewards", icon: "gift" },
  { to: "/profile", label: "Profile", icon: "user" },
];

// Extra destinations. On phones they are reached from the pages themselves, so these only appear in the desktop sidebar.
const DESKTOP_ITEMS = [
  { to: "/favorites", label: "Favorites", icon: "heart" },
  { to: "/ai-assistant", label: "AI assistant", icon: "sparkle" },
  { to: "/contact", label: "Contact", icon: "chat" },
];

const linkClass = ({ isActive }) => `bottom-nav__link${isActive ? " is-active" : ""}`;

// Phones: thumb-friendly bottom tab bar. Desktop (1024px and up): the same <nav> becomes a left sidebar (see index.css).
export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main">
      <Link to="/" className="bottom-nav__brand" aria-label="Brew Go home">
        <img src={logo} alt="" width="120" height="31" decoding="async" />
      </Link>
      <ul>
        {ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end} className={linkClass}>
              <Icon name={item.icon} size={22} />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
        {DESKTOP_ITEMS.map((item, i) => (
          <li key={item.to} className={`bottom-nav__desk${i === 0 ? " bottom-nav__desk--first" : ""}`}>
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
