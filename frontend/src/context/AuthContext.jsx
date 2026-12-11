import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { fetchCart, fetchMe, fetchWishlist } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [loadingAuth, setLoadingAuth] = useState(true);

  const syncUserLists = useCallback(async () => {
    try {
      const [c, w] = await Promise.all([fetchCart(), fetchWishlist()]);
      setCart(c);
      setWishlist(w);
    } catch {
      setCart([]);
      setWishlist([]);
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("shoppulse_token");
    if (!token) {
      setLoadingAuth(false);
      return;
    }
    fetchMe()
      .then((res) => {
        setUser(res.user);
        return syncUserLists();
      })
      .catch(() => {
        localStorage.removeItem("shoppulse_token");
        setUser(null);
      })
      .finally(() => setLoadingAuth(false));
  }, [syncUserLists]);

  const loginSuccess = async (payload) => {
    localStorage.setItem("shoppulse_token", payload.token);
    setUser(payload.user);
    await syncUserLists();
  };

  const logout = () => {
    localStorage.removeItem("shoppulse_token");
    setUser(null);
    setCart([]);
    setWishlist([]);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        cart,
        setCart,
        wishlist,
        setWishlist,
        loadingAuth,
        loginSuccess,
        logout,
        syncUserLists,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
