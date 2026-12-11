import {PasswordInput} from "../components/Workspace";
import { useContext, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { AuthContext } from "../context/auth";
import { toast } from "react-toastify";

function Login() {
  const { login } = useContext(AuthContext);
  const [form, setForm] = useState({ email: "", password: "" });
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState("");
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);setFeedback("");

    try {
      const res = await api.post("/auth/login", form, { anonymous: true });

      login(res.data.user, res.data.token);
      toast.success("Logged in successfully!");
      navigate(res.data.user.emailVerified ? "/" : "/profile");
    } catch (error) {
      setFeedback(error.response?.data?.message || "Could not sign in.");
    } finally { setBusy(false); }
  };

  return (
    <main className="auth-surface">
        <h1>Sign in</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="Login-email">Email Address</label>
            <input
              id="Login-email" name="email"
              type="email"
              autoComplete="username" placeholder="you@example.com"
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group mb-6">
            <label htmlFor="Login-password">Password</label>
            <PasswordInput
              id="Login-password" name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              onChange={handleChange}
              required
            />
          </div>

          {feedback && <p className="field-error" role="alert">{feedback}</p>}
          <button type="submit" className="w-full btn" disabled={busy}>
            Login
          </button>
        </form>

        <div className="text-center mt-6 text-muted" style={{ fontSize: '0.9rem' }}>
          <p><Link to="/request-password-reset">Forgot your password?</Link></p>
          Don't have an account? <Link to="/register" style={{ fontWeight: 600 }}>Register</Link>
        </div>
    </main>
  );
}

export default Login;
