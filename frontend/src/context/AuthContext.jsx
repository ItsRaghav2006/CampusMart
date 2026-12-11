import { useState, useEffect } from "react";
import { AuthContext } from "./auth";

function restoreUser() {
  try {
    return localStorage.getItem("token") ? JSON.parse(localStorage.getItem("user")) : null;
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem("user");
  localStorage.removeItem("token");
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(restoreUser);

  useEffect(() => {
    const expired = () => setUser(null);
    const sync = (event) => {
      if (!event.key || event.key === "token" || event.key === "user") setUser(restoreUser());
    };
    window.addEventListener("campusmart:session-expired", expired);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("campusmart:session-expired", expired);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updateUser = userData => {
    localStorage.setItem("user", JSON.stringify(userData));
    setUser(userData);
  };

  const login = (userData, token) => {
    localStorage.setItem("token", token);
    updateUser(userData);
  };

  const logout = () => {
    clearSession();
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, login, logout, updateUser }}>{children}</AuthContext.Provider>;
}
