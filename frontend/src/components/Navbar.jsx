import { assetUrl } from "../api/axios";
import { Link } from "react-router-dom";
import { useContext, useState } from "react";
import { AuthContext } from "../context/auth";
import { ThemeContext } from "../context/theme";

function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { theme, toggleTheme } = useContext(ThemeContext);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  return (
    <nav className="glass-nav justify-between">
      <div className="nav-brand">
        <Link to="/" style={{ fontSize: '22px', fontWeight: '800', color: 'var(--primary)', letterSpacing: '-0.5px' }}>
          CampusMart 
        </Link>
      </div>

      <div className="nav-links flex items-center gap-6" style={{ fontWeight: '500' }}>
        <Link to="/">Home</Link>

        <button 
          onClick={toggleTheme} 
          style={{ background: 'transparent', border: 'none', fontSize: '20px', cursor: 'pointer', padding: '0 8px', boxShadow: 'none' }}
          title="Toggle Theme"
        >
          {theme === "light" ? "🌙" : "☀️"}
        </button>

        {!user ? (
          <>
            <Link to="/login">Login</Link>
            <Link to="/register" className="btn">Register</Link>
          </>
        ) : (
          <div className="flex items-center gap-6">
            {user.emailVerified && <Link to="/commerce">Marketplace</Link>}
            {user.emailVerified && <Link to="/intelligence">Shopping tools</Link>}
            {user.role === "admin" && user.emailVerified && (
              <Link to="/admin">Admin Panel</Link>
            )}
            
            {user.role === "student" && (
              <>
                {user.emailVerified && <Link to="/add-product">Add Product</Link>}
                <Link to="/seller-orders">Orders</Link>
              </>
            )}

            <div style={{ position: 'relative' }}>
              <button 
                onClick={() => setDropdownOpen(!dropdownOpen)} 
                className="flex items-center gap-2"
                style={{ background: 'transparent', padding: '0', border: 'none', boxShadow: 'none', color: 'var(--text-main)' }}
              >
                {user.profile_image ? (
                  <img
                    src={assetUrl(user.profile_image)}
                    alt="Profile"
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: '2px solid var(--border-color)'
                    }}
                  />
                ) : (
                  <div style={{ width: "36px", height: "36px", borderRadius: "50%", background: "var(--border-color)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    👤
                  </div>
                )}
                <span style={{ fontWeight: 600, fontSize: '14px' }}>{user.name}</span>
                <span style={{ fontSize: '10px' }}>▼</span>
              </button>

              {dropdownOpen && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '10px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius)',
                  boxShadow: 'var(--shadow-card)',
                  width: '180px',
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  zIndex: 100
                }}>
                  <Link to="/profile" onClick={() => setDropdownOpen(false)} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', display: 'block', color: 'var(--text-main)', fontSize: '14px' }}>Profile</Link>
                  {user.role === "student" && (
                    <Link to="/dashboard" onClick={() => setDropdownOpen(false)} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)', display: 'block', color: 'var(--text-main)', fontSize: '14px' }}>Dashboard</Link>
                  )}
                  <button 
                    onClick={() => { logout(); setDropdownOpen(false); }} 
                    style={{ padding: '12px 16px', background: 'transparent', color: 'var(--danger)', border: 'none', boxShadow: 'none', textAlign: 'left', width: '100%', borderRadius: 0, fontSize: '14px' }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
