import { useEffect, useState } from "react";
import { fetchMyOrders } from "../services/api";
import { Package } from "lucide-react";

function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyOrders()
      .then(setOrders)
      .catch((err) => console.error("Error fetching orders:", err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="page-container"><p>Loading orders...</p></div>;
  }

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h1>My Orders</h1>
          <p>Track your order history and delivery status</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="empty-state-card">
          <Package size={36} />
          <h3>No orders placed yet</h3>
          <p>Add items to your cart and complete checkout to track orders here.</p>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <div className="order-card" key={order.id}>
              <div className="order-top">
                <div>
                  <strong>{order.order_number}</strong>
                  <span>{new Date(order.created_at).toLocaleString()}</span>
                </div>
                <span className={`order-status ${order.status.toLowerCase()}`}>
                  {order.status}
                </span>
              </div>

              <div className="order-items-list">
                {order.items?.map((item, idx) => (
                  <div className="order-item-row" key={idx}>
                    <span>{item.product_name} × {item.quantity}</span>
                    <span>₹{(Number(item.price_at_purchase) * item.quantity).toLocaleString("en-IN")}</span>
                  </div>
                ))}
              </div>

              <div className="order-bottom">
                <span>Ship to: {order.shipping_address} ({order.payment_method})</span>
                <strong>Total: ₹{Number(order.total_amount).toLocaleString("en-IN")}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default OrdersPage;
