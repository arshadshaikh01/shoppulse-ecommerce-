import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000/api";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("shoppulse_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const registerUser = (data) => api.post("/auth/register", data).then((r) => r.data);
export const loginUser = (data) => api.post("/auth/login", data).then((r) => r.data);
export const fetchMe = () => api.get("/auth/me").then((r) => r.data);

export const fetchProducts = (params) => api.get("/products", { params }).then((r) => r.data);
export const createProduct = (data) => api.post("/products", data).then((r) => r.data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data).then((r) => r.data);
export const deleteProduct = (id) => api.delete(`/products/${id}`).then((r) => r.data);

export const fetchCart = () => api.get("/cart").then((r) => r.data);
export const addToCart = (productId, quantity = 1) =>
  api.post("/cart", { product_id: productId, quantity }).then((r) => r.data);
export const updateCartQty = (productId, quantity) =>
  api.put(`/cart/${productId}`, { quantity }).then((r) => r.data);
export const removeFromCart = (productId) =>
  api.delete(`/cart/${productId}`).then((r) => r.data);

export const fetchWishlist = () => api.get("/wishlist").then((r) => r.data);
export const toggleWishlist = (productId) =>
  api.post("/wishlist/toggle", { product_id: productId }).then((r) => r.data);

export const placeOrder = (data) => api.post("/orders", data).then((r) => r.data);
export const fetchMyOrders = () => api.get("/orders/my").then((r) => r.data);
export const fetchAllOrdersAdmin = () => api.get("/orders/admin/all").then((r) => r.data);
export const updateOrderStatusAdmin = (id, status) =>
  api.patch(`/orders/${id}/status`, { status }).then((r) => r.data);
export const fetchAdminStats = () => api.get("/orders/admin/stats").then((r) => r.data);

export default api;
