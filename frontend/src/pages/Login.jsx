import { useContext, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { AuthContext } from "../context/auth";
import { toast } from "react-toastify";

function Login() {
  const { login } = useContext(AuthContext);
  const [form, setForm] = useState({ email: "", password: "" });
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const res = await api.post("/auth/login", form, { anonymous: true });

      login(res.data.user, res.data.token);
      toast.success("Logged in successfully!");
      navigate(res.data.user.emailVerified ? "/" : "/profile");
    } catch (error) {
      toast.error(error.response?.data?.message || "Login failed");
    }
  };

  return (
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel" style={{ width: '100%', maxWidth: '450px' }}>
        <h2 className="text-center mb-6">Welcome Back</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email Address</label>
            <input 
              name="email" 
              type="email" 
              placeholder="you@campus.edu" 
              onChange={handleChange} 
              required 
            />
          </div>
          
          <div className="form-group mb-6">
            <label>Password</label>
            <input 
              name="password" 
              type="password" 
              placeholder="••••••••" 
              onChange={handleChange} 
              required 
            />
          </div>
          
          <button type="submit" className="w-full btn" style={{ padding: '0.8rem' }}>
            Login
          </button>
        </form>
        
        <div className="text-center mt-6 text-muted" style={{ fontSize: '0.9rem' }}>
          <p><Link to="/request-password-reset">Forgot your password?</Link></p>
          Don't have an account? <Link to="/register" style={{ fontWeight: 600 }}>Register</Link>
        </div>
      </div>
    </div>
  );
}

export default Login;
