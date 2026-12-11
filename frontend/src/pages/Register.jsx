import {PasswordInput} from "../components/Workspace";
import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { toast } from "react-toastify";

function Register() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: ""
  });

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
      const { data } = await api.post("/auth/register", form, { anonymous: true });
      toast.success(data.message);
      navigate("/login");
    } catch (error) {
      setFeedback(error.response?.data?.message || "Could not create your account.");
    } finally { setBusy(false); }
  };

  return (
    <main className="auth-surface">
        <h1>Create an account</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="Register-name">Full Name</label>
            <input
              id="Register-name" name="name"
              type="text"
              autoComplete="name"
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="Register-email">Email Address</label>
            <input
              id="Register-email" name="email"
              type="email"
              autoComplete="email" placeholder="you@example.com"
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-campus">Campus affiliation (optional)</label>
            <input id="register-campus" name="campus" autoComplete="organization" maxLength={100} onChange={handleChange} aria-describedby="campus-help" />
            <small id="campus-help">Self-reported. Email verification confirms ownership of your inbox.</small>
          </div>
          <div className="form-group mb-6">
            <label htmlFor="Register-password">Password</label>
            <PasswordInput
              id="Register-password" name="password"
              autoComplete="new-password"
              minLength={10}
              placeholder="••••••••"
              onChange={handleChange}
              required
            />
          </div>

          {feedback && <p className="field-error" role="alert">{feedback}</p>}
          <button type="submit" className="w-full btn" disabled={busy}>
            Register
          </button>
        </form>

        <div className="text-center mt-6 text-muted" style={{ fontSize: '0.9rem' }}>
          Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Login</Link>
        </div>
    </main>
  );
}

export default Register;
