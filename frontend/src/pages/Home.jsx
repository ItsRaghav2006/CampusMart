import { Link } from "react-router-dom";
import Products from "./Products";
import { useContext } from "react";
import { AuthContext } from "../context/auth";

function Home() {
  const { user } = useContext(AuthContext);

  const scrollToProducts = () => {
    document.getElementById("products-section")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div>
      <div className="hero-section">
        <div className="container" style={{ padding: "0" }}>
          <h1 className="hero-title">
            The Ultimate <span style={{ color: "var(--primary)" }}>Campus Marketplace</span>
          </h1>
          <p className="hero-subtitle">
            Buy and sell textbooks, electronics, and essentials safely within your campus community. Zero hassle, instant connections.
          </p>
          <div className="flex justify-center gap-4">
            <button onClick={scrollToProducts} className="btn">
              Shop Now
            </button>
            <Link to="/discover" className="btn btn-secondary">Discover listings</Link>
            {!user ? (
              <Link to="/register" className="btn btn-secondary">
                Start Selling
              </Link>
            ) : user.role === "student" ? (
              <Link to="/add-product" className="btn btn-secondary">
                Sell an Item
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="container">
        <div className="features-grid">
          <div className="card feature-card">
            <div className="feature-icon">🎓</div>
            <h3 className="section-title" style={{ fontSize: '18px' }}>Student Exclusive</h3>
            <p className="text-muted">Safe, verified transactions within your own campus network.</p>
          </div>
          <div className="card feature-card">
            <div className="feature-icon">⚡</div>
            <h3 className="section-title" style={{ fontSize: '18px' }}>Instant Connections</h3>
            <p className="text-muted">Meet up and exchange items directly with your peers.</p>
          </div>
          <div className="card feature-card">
            <div className="feature-icon">💰</div>
            <h3 className="section-title" style={{ fontSize: '18px' }}>Save Money</h3>
            <p className="text-muted">Find great deals on used textbooks and dorm essentials.</p>
          </div>
        </div>

        <div id="products-section">
          <Products />
        </div>
      </div>
    </div>
  );
}

export default Home;
