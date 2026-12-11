import { useContext } from "react";
import { Link,Navigate } from "react-router-dom";
import { AuthContext } from "../context/auth";

function RoleProtectedRoute({ children, allowedRoles, requireVerified = false }) {
  const { user } = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <main className="market-wrap discovery-page"><h1>Access restricted</h1><p>This page requires a different CampusMart role.</p><Link className="btn primary-action" to="/">Return home</Link></main>;
  }

  if (requireVerified && !user.emailVerified) return <Navigate to="/profile" replace />;

  return children;
}

export default RoleProtectedRoute;
