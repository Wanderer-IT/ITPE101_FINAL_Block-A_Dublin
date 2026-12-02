import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import Icon from "./Icon";

// The bag button with its item count. It opens the cart popup (signed-out visitors are sent to log in first).
export default function CartButton({ className = "icon-btn cart-btn", showZero = true }) {
  const { user } = useAuth();
  const { itemCount, openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  if (!showZero && itemCount === 0) return null;
  const onClick = () => (user ? openCart() : navigate("/login", { state: { from: location } }));
  return (
    <button type="button" className={className} aria-label={`Cart, ${itemCount} items`} aria-haspopup="dialog" onClick={onClick}>
      <Icon name="bag" />
      {itemCount > 0 && <span className="cart-btn__count">{itemCount}</span>}
    </button>
  );
}
