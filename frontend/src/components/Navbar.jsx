import {
  ShoppingBag,
  Search,
  Heart,
  ShoppingCart,
  Package,
  ShieldCheck,
  LogOut,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

function Navbar({
  search,
  onSearchChange,
  activePage,
  onNavigate,
  onOpenCart,
  onOpenAuth,
}) {
  const { user, cart, wishlist, logout } = useAuth();
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="navbar">
      <div className="nav-inner">
        <div className="nav-brand" onClick={() => onNavigate("store")}>
          <div className="brand-badge">
            <ShoppingBag size={20} />
          </div>
          <div>
            <strong>ShopPulse</strong>
            <span>Full-Stack Storefront</span>
          </div>
        </div>

        <div className="nav-search">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search laptops, headphones, chairs..."
            value={search}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (activePage !== "store") onNavigate("store");
            }}
          />
        </div>

        <div className="nav-actions">
          <button
            type="button"
            className={`nav-link-btn ${activePage === "wishlist" ? "active" : ""}`}
            onClick={() => (user ? onNavigate("wishlist") : onOpenAuth())}
          >
            <Heart size={17} />
            <span>Wishlist ({wishlist.length})</span>
          </button>

          <button
            type="button"
            className={`nav-link-btn ${activePage === "orders" ? "active" : ""}`}
            onClick={() => (user ? onNavigate("orders") : onOpenAuth())}
          >
            <Package size={17} />
            <span>Orders</span>
          </button>

          {user?.role === "admin" && (
            <button
              type="button"
              className={`nav-link-btn admin-btn ${activePage === "admin" ? "active" : ""}`}
              onClick={() => onNavigate("admin")}
            >
              <ShieldCheck size={17} />
              <span>Admin</span>
            </button>
          )}

          <button type="button" className="cart-pill-btn" onClick={onOpenCart}>
            <ShoppingCart size={17} />
            <span>Cart</span>
            <span className="cart-badge">{cartCount}</span>
          </button>

          {user ? (
            <div className="user-chip">
              <User size={15} />
              <span>{user.name.split(" ")[0]}</span>
              <button type="button" onClick={logout} title="Logout">
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button type="button" className="login-pill-btn" onClick={onOpenAuth}>
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
