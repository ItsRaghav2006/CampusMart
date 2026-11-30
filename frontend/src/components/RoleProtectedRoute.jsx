import { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthContext } from "../context/auth";

function RoleProtectedRoute({ children, allowedRoles, requireVerified = false }) {
  const { user } = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to="/" />;
  }

  if (requireVerified && !user.emailVerified) return <Navigate to="/profile" replace />;

  return children;
}

export default RoleProtectedRoute;
