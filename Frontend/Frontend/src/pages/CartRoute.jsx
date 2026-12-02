import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { useCart } from "../context/CartContext";

// Old /cart links and bookmarks: the cart is a popup now, so show it over the menu.
export default function CartRoute() {
  const { openCart } = useCart();
  useEffect(() => { openCart(); }, [openCart]);
  return <Navigate to="/" replace />;
}
