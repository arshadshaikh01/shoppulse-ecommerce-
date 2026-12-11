import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./context/AuthContext";
import {
  addToCart,
  fetchProducts,
  toggleWishlist,
} from "./services/api";
import Navbar from "./components/Navbar";
import ProductCard from "./components/ProductCard";
import CartDrawer from "./components/CartDrawer";
import AuthModal from "./components/AuthModal";
import AdminDashboard from "./components/AdminDashboard";
import OrdersPage from "./pages/OrdersPage";
import { Heart } from "lucide-react";

const CATEGORIES = ["All", "Electronics", "Accessories", "Fashion", "Wearables", "Home & Office"];

function App() {
  const { user, wishlist, setCart, setWishlist } = useAuth();
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("newest");
  const [activePage, setActivePage] = useState("store"); // 'store' | 'wishlist' | 'orders' | 'admin'
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState("");

  const loadProducts = useCallback(async () => {
    try {
      const data = await fetchProducts({ search, category, sort });
      setProducts(data);
    } catch (err) {
      console.error("Failed loading products:", err);
    }
  }, [search, category, sort]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const handleAddToCart = async (productId) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    try {
      const updatedCart = await addToCart(productId, 1);
      setCart(updatedCart);
      setToast("Added to shopping cart");
    } catch (err) {
      setToast(err.response?.data?.message || "Could not add to cart");
    }
  };

  const handleToggleWishlist = async (productId) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    try {
      const updated = await toggleWishlist(productId);
      setWishlist(updated);
      setToast("Wishlist updated");
    } catch (err) {
      setToast(err.response?.data?.message || "Could not update wishlist");
    }
  };

  const wishIds = new Set(wishlist.map((w) => w.product_id));

  return (
    <div className="app-shell">
      <Navbar
        search={search}
        onSearchChange={setSearch}
        activePage={activePage}
        onNavigate={setActivePage}
        onOpenCart={() => setCartOpen(true)}
        onOpenAuth={() => setAuthOpen(true)}
      />

      {toast && <div className="toast-banner">{toast}</div>}

      <main className="main-wrap">
        {activePage === "store" && (
          <div className="page-container">
            <section className="hero-banner">
              <div>
                <span className="hero-tag">NEW ARRIVALS • FULL-STACK STORE</span>
                <h1>Upgrade Your Tech &amp; Workspace</h1>
                <p>
                  Curated laptops, peripherals, wearables, and everyday essentials with
                  real-time MySQL inventory and instant checkout.
                </p>
              </div>
            </section>

            <div className="filter-bar">
              <div className="category-pills">
                {CATEGORIES.map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    className={category === cat ? "active" : ""}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="newest">Sort: Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>

            <div className="product-grid">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  isWishlisted={wishIds.has(p.id)}
                  onAddToCart={handleAddToCart}
                  onToggleWishlist={handleToggleWishlist}
                />
              ))}
            </div>
          </div>
        )}

        {activePage === "wishlist" && (
          <div className="page-container">
            <div className="page-header-row">
              <div>
                <h1>Saved Wishlist</h1>
                <p>Products you saved for later</p>
              </div>
            </div>
            {wishlist.length === 0 ? (
              <div className="empty-state-card">
                <Heart size={36} />
                <h3>Your wishlist is empty</h3>
                <p>Tap the heart icon on any product to save it here.</p>
              </div>
            ) : (
              <div className="product-grid">
                {wishlist.map((w) => (
                  <ProductCard
                    key={w.product_id}
                    product={{
                      id: w.product_id,
                      name: w.name,
                      price: w.price,
                      stock: w.stock,
                      category: w.category,
                      rating: w.rating,
                      image_url: w.image_url,
                      description: "",
                    }}
                    isWishlisted
                    onAddToCart={handleAddToCart}
                    onToggleWishlist={handleToggleWishlist}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activePage === "orders" && <OrdersPage />}

        {activePage === "admin" && user?.role === "admin" && (
          <AdminDashboard onCatalogChanged={loadProducts} />
        )}
      </main>

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderSuccess={() => {
          loadProducts();
          setTimeout(() => {
            setCartOpen(false);
            setActivePage("orders");
          }, 900);
        }}
        onOpenAuth={() => setAuthOpen(true)}
      />

      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}

export default App;
