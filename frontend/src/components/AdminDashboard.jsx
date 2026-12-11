import { useCallback, useEffect, useState } from "react";
import {
  createProduct,
  deleteProduct,
  fetchAdminStats,
  fetchAllOrdersAdmin,
  fetchProducts,
  updateOrderStatusAdmin,
  updateProduct,
} from "../services/api";
import { Plus, Pencil, Trash2, IndianRupee, PackageCheck, AlertTriangle, Users, X } from "lucide-react";

const ORDER_STATUSES = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

const EMPTY_FORM = {
  name: "",
  category: "Electronics",
  price: "",
  stock: "",
  rating: "4.5",
  image_url: "",
  description: "",
};

function AdminDashboard({ onCatalogChanged }) {
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState("products");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadAdminData = useCallback(async () => {
    try {
      const [s, p, o] = await Promise.all([
        fetchAdminStats(),
        fetchProducts(),
        fetchAllOrdersAdmin(),
      ]);
      setStats(s);
      setProducts(p);
      setOrders(o);
    } catch (err) {
      console.error("Failed loading admin data:", err);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      price: String(p.price),
      stock: String(p.stock),
      rating: String(p.rating || 4.5),
      image_url: p.image_url || "",
      description: p.description || "",
    });
    setModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (editingId) {
      await updateProduct(editingId, form);
    } else {
      await createProduct(form);
    }
    setModalOpen(false);
    await loadAdminData();
    if (onCatalogChanged) onCatalogChanged();
  };

  const handleDeleteProduct = async (id) => {
    await deleteProduct(id);
    await loadAdminData();
    if (onCatalogChanged) onCatalogChanged();
  };

  const handleOrderStatus = async (orderId, status) => {
    await updateOrderStatusAdmin(orderId, status);
    await loadAdminData();
  };

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h1>Admin Dashboard</h1>
          <p>Manage product inventory, pricing, and customer order fulfillment</p>
        </div>
        <button type="button" className="btn-primary" onClick={openAdd}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      {stats && (
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-top">
              <span>Total Revenue</span>
              <IndianRupee size={18} className="kpi-blue" />
            </div>
            <strong>₹{Number(stats.total_revenue).toLocaleString("en-IN")}</strong>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span>Total Orders</span>
              <PackageCheck size={18} className="kpi-green" />
            </div>
            <strong>{stats.total_orders}</strong>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span>Low Stock Alerts</span>
              <AlertTriangle size={18} className="kpi-amber" />
            </div>
            <strong>{stats.low_stock}</strong>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span>Registered Customers</span>
              <Users size={18} className="kpi-purple" />
            </div>
            <strong>{stats.total_customers}</strong>
          </div>
        </div>
      )}

      <div className="admin-tabs">
        <button
          type="button"
          className={activeTab === "products" ? "active" : ""}
          onClick={() => setActiveTab("products")}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          className={activeTab === "orders" ? "active" : ""}
          onClick={() => setActiveTab("orders")}
        >
          Customer Orders ({orders.length})
        </button>
      </div>

      {activeTab === "products" ? (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="prod-cell">
                      <img src={p.image_url} alt={p.name} />
                      <span>{p.name}</span>
                    </div>
                  </td>
                  <td>{p.category}</td>
                  <td>₹{Number(p.price).toLocaleString("en-IN")}</td>
                  <td>
                    <span className={`stock-pill ${p.stock <= 5 ? "low" : "ok"}`}>
                      {p.stock} left
                    </span>
                  </td>
                  <td className="action-cell">
                    <button type="button" onClick={() => openEdit(p)} title="Edit">
                      <Pencil size={14} />
                    </button>
                    <button type="button" className="danger" onClick={() => handleDeleteProduct(p.id)} title="Delete">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-card">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty-cell">No customer orders yet.</td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id}>
                    <td><strong>{o.order_number}</strong></td>
                    <td>{o.customer_name || `User #${o.user_id}`}</td>
                    <td>{o.items?.map((i) => `${i.product_name} ×${i.quantity}`).join(", ")}</td>
                    <td>₹{Number(o.total_amount).toLocaleString("en-IN")}</td>
                    <td>
                      <select
                        className="status-dropdown"
                        value={o.status}
                        onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-head">
              <h3>{editingId ? "Edit Product" : "Add New Product"}</h3>
              <button type="button" className="icon-close" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="auth-form">
              <div className="field-group">
                <label>Product Name</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="two-col">
                <div className="field-group">
                  <label>Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Fashion">Fashion</option>
                    <option value="Wearables">Wearables</option>
                    <option value="Home & Office">Home &amp; Office</option>
                  </select>
                </div>
                <div className="field-group">
                  <label>Price (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                  />
                </div>
              </div>
              <div className="two-col">
                <div className="field-group">
                  <label>Stock Qty</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label>Image URL</label>
                  <input
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  />
                </div>
              </div>
              <div className="field-group">
                <label>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <button type="submit" className="btn-primary full-width">
                {editingId ? "Update Product" : "Create Product"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
