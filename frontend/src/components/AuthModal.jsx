import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { loginUser, registerUser } from "../services/api";
import { X, Lock } from "lucide-react";

function AuthModal({ isOpen, onClose }) {
  const { loginSuccess } = useAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const submitCredentials = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data =
        mode === "login"
          ? await loginUser({ email, password })
          : await registerUser({ name, email, password });
      await loginSuccess(data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail, demoPass) => {
    setError("");
    setLoading(true);
    try {
      const data = await loginUser({ email: demoEmail, password: demoPass });
      await loginSuccess(data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Demo login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-box auth-modal">
        <div className="modal-head">
          <div className="modal-title">
            <Lock size={18} />
            <h3>{mode === "login" ? "Sign in to ShopPulse" : "Create Account"}</h3>
          </div>
          <button type="button" className="icon-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="demo-login-bar">
          <span>Quick Demo:</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => quickLogin("demo@shoppulse.dev", "demo123")}
          >
            Customer Demo
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => quickLogin("admin@shoppulse.dev", "admin123")}
          >
            Admin Demo
          </button>
        </div>

        <form onSubmit={submitCredentials} className="auth-form">
          {mode === "register" && (
            <div className="field-group">
              <label>Full Name</label>
              <input
                type="text"
                required
                placeholder="Arshad Shaikh"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}

          <div className="field-group">
            <label>Email</label>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label>Password</label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className="form-error">{error}</div>}

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Register"}
          </button>
        </form>

        <div className="auth-switch">
          {mode === "login" ? (
            <p>
              New to ShopPulse?{" "}
              <button type="button" onClick={() => setMode("register")}>
                Create an account
              </button>
            </p>
          ) : (
            <p>
              Already registered?{" "}
              <button type="button" onClick={() => setMode("login")}>
                Sign in
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default AuthModal;
