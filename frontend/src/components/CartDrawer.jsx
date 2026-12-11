import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { placeOrder, removeFromCart, updateCartQty } from "../services/api";
import { X, Minus, Plus, Trash2, ShoppingBag, CheckCircle2 } from "lucide-react";

function CartDrawer({ isOpen, onClose, onOrderSuccess, onOpenAuth }) {
  const { user, cart, setCart, syncUserLists } = useAuth();
  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Card");
  const [checkingOut, setCheckingOut] = useState(false);
  const [orderNotice, setOrderNotice] = useState("");
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const handleQty = async (productId, newQty) => {
    if (newQty < 1) return;
    try {
      const updated = await updateCartQty(productId, newQty);
      setCart(updated);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update quantity");
    }
  };

  const handleRemove = async (productId) => {
    try {
      const updated = await removeFromCart(productId);
      setCart(updated);
    } catch (err) {
      setError(err.response?.data?.message || "Could not remove item");
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError("");
    setOrderNotice("");
    setCheckingOut(true);
    try {
      const order = await placeOrder({
        shipping_address: address,
        payment_method: paymentMethod,
      });
      await syncUserLists();
      setAddress("");
      setOrderNotice(`Order ${order.order_number} placed successfully!`);
      if (onOrderSuccess) onOrderSuccess();
    } catch (err) {
      setError(err.response?.data?.message || "Checkout failed");
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div className="modal-title">
            <ShoppingBag size={18} />
            <h3>Shopping Cart ({cart.length})</h3>
          </div>
          <button type="button" className="icon-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {!user ? (
          <div className="drawer-empty">
            <p>Sign in to add products to your cart and place orders.</p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
            >
              Sign In
            </button>
          </div>
        ) : (
          <>
            <div className="drawer-body">
              {orderNotice && (
                <div className="order-success-banner">
                  <CheckCircle2 size={16} />
                  <span>{orderNotice}</span>
                </div>
              )}

              {cart.length === 0 ? (
                <div className="drawer-empty">
                  <p>Your shopping cart is empty.</p>
                </div>
              ) : (
                cart.map((item) => (
                  <div className="cart-row" key={item.product_id}>
                    <img src={item.image_url} alt={item.name} />
                    <div className="cart-row-info">
                      <h4>{item.name}</h4>
                      <span className="cart-price">₹{Number(item.price).toLocaleString("en-IN")}</span>
                      <div className="qty-controls">
                        <button type="button" onClick={() => handleQty(item.product_id, item.quantity - 1)}>
                          <Minus size={13} />
                        </button>
                        <span>{item.quantity}</span>
                        <button type="button" onClick={() => handleQty(item.product_id, item.quantity + 1)}>
                          <Plus size={13} />
                        </button>
                        <button
                          type="button"
                          className="remove-item"
                          onClick={() => handleRemove(item.product_id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <form className="drawer-footer" onSubmit={handleCheckout}>
                <div className="subtotal-row">
                  <span>Subtotal</span>
                  <strong>₹{subtotal.toLocaleString("en-IN")}</strong>
                </div>

                <textarea
                  rows={2}
                  required
                  placeholder="Enter delivery address (City, State, PIN)..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />

                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  <option value="Card">Credit / Debit Card</option>
                  <option value="UPI">UPI Instant Pay</option>
                  <option value="COD">Cash on Delivery</option>
                </select>

                {error && <div className="form-error">{error}</div>}

                <button type="submit" className="btn-primary full-width" disabled={checkingOut}>
                  {checkingOut ? "Placing Order..." : `Place Order • ₹${subtotal.toLocaleString("en-IN")}`}
                </button>
              </form>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

export default CartDrawer;
