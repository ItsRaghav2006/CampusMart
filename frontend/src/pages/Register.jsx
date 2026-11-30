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

  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const { data } = await api.post("/auth/register", form, { anonymous: true });
      toast.success(data.message);
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Error registering");
    }
  };

  return (
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel" style={{ width: '100%', maxWidth: '450px' }}>
        <h2 className="text-center mb-6">Create an Account</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name</label>
            <input 
              name="name" 
              type="text"
              placeholder="John Doe" 
              onChange={handleChange} 
              required 
            />
          </div>
          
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
              minLength={10}
              placeholder="••••••••" 
              onChange={handleChange} 
              required 
            />
          </div>
          
          <button type="submit" className="w-full btn" style={{ padding: '0.8rem' }}>
            Register
          </button>
        </form>
        
        <div className="text-center mt-6 text-muted" style={{ fontSize: '0.9rem' }}>
          Already have an account? <Link to="/login" style={{ fontWeight: 600 }}>Login</Link>
        </div>
      </div>
    </div>
  );
}

export default Register;
