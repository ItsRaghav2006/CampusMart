import {assetUrl} from "../api/axios";
import NoticeBell from "./NoticeBell";
import { useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthContext } from "../context/auth";
import { ThemeContext } from "../context/theme";
import { Icon, Wordmark } from "./Marketplace";

export default function Navbar() {
  const { user, logout } = useContext(AuthContext);
  const { theme, setTheme } = useContext(ThemeContext);
  const location = useLocation();
  const verified = user?.emailVerified;
  const {pathname,hash} = location;
  const current = destination => ({
    explore: pathname==="/discover" || pathname.startsWith("/product/"),
    assistant: pathname==="/intelligence" && !["#analytics","#trust"].includes(hash),
    messages: pathname==="/commerce" && hash==="#messages",
    listings: ["/my-listings","/add-product"].includes(pathname) || pathname.startsWith("/edit-product/"),
    analytics: pathname==="/seller/analytics",
    admin: pathname==="/admin" || pathname.startsWith("/admin/"),
    wishlist: pathname==="/commerce" && hash==="#wishlist",
  })[destination] ? "page" : undefined;
  return (
    <header className="market-header">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="header-inner">
        <Wordmark />
        <span className="brand-tagline">
          The Student
          <br /> Marketplace
        </span>
        <nav className="desktop-nav" aria-label="Primary">
          <Link className="explore-link" aria-current={current("explore")} to="/discover">
            <Icon name="grid" />
            Explore
          </Link>
          <Link aria-current={current("assistant")} to="/intelligence"><Icon name="spark"/>AI Assistant</Link>
          {verified && <Link aria-current={current("messages")} to="/commerce#messages">Messages</Link>}
          {verified && user.role === "student" && (
            <>
              <Link aria-current={current("listings")} to="/my-listings">My listings</Link>
              <Link aria-current={current("analytics")} to="/seller/analytics">Analytics</Link>
            </>
          )}
          {verified && user.role === "admin" && <Link aria-current={current("admin")} to="/admin">Admin</Link>}
        </nav>
        <div className="header-actions">
          {verified && (
            <>
              <NoticeBell key={user._id} />
              <Link
                className="icon-button desktop-shortcut"
                aria-label="Wishlist" aria-current={current("wishlist")}
                to="/commerce#wishlist"
              >
                <Icon name="heart" />
              </Link>
            </>
          )}
          {!user && (
            <Link className="sign-in-link" to="/login">
              Sign in
            </Link>
          )}
          <details className="header-menu" key={location.key} onKeyDown={(event)=>{
            if(event.key==="Escape"&&event.currentTarget.open){
              event.currentTarget.open=false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}>
            <summary
              aria-label={
                user ? "Account and navigation" : "Navigation and theme"
              }
            >
              {user ? (
                <span>{user.profile_image ? <img className="nav-avatar" src={assetUrl(user.profile_image)} alt=""/> : user.name?.[0]?.toUpperCase() || "U"}</span>
              ) : (
                <Icon name="menu" />
              )}
            </summary>
            <div className="menu-panel">
              <Link className="menu-mobile-primary" aria-current={current("explore")} to="/discover">Explore marketplace</Link>
              <Link className="menu-mobile-primary" aria-current={current("assistant")} to="/intelligence">Shopping tools</Link>
              {verified && (
                <>
                  <Link to="/commerce">Orders and checkout</Link>
                  <Link className="menu-mobile-primary" aria-current={current("messages")} to="/commerce#messages">Messages</Link>
                  <Link to="/commerce#wishlist">Wishlist</Link>
                  <Link to="/commerce#notifications">Notifications</Link>
                </>
              )}
              {verified && user.role === "student" && (
                <>
                  <Link className="menu-mobile-primary" aria-current={current("listings")} to="/my-listings">My listings</Link>
                  <Link to="/seller-orders">Seller orders</Link>
                  <Link className="menu-mobile-primary" aria-current={current("analytics")} to="/seller/analytics">Analytics</Link>
                  <Link to="/add-product">Sell an item</Link>
                </>
              )}
              {verified && user.role === "admin" && (
                <Link className="menu-mobile-primary" aria-current={current("admin")} to="/admin">Admin dashboard</Link>
              )}
              {user ? (
                <>
                  <Link to="/profile">Profile and verification</Link>
                  <button type="button" onClick={logout}>
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login">Sign in</Link>
                  <Link to="/register">Create account</Link>
                </>
              )}
              <label>
                Appearance
                <select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value)}
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                  <option value="system">System</option>
                </select>
              </label>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
