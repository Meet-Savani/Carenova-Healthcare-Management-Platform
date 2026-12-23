import { createContext, useContext, useEffect, useState } from "react";
import api from "@/services/api";

const AuthContext = createContext(undefined);
const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 1 day

const setClientSession = (token, userData) => {
  const expiresAt = String(Date.now() + SESSION_DURATION_MS);
  if (token) localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(userData));
  localStorage.setItem("role", userData.role);
  localStorage.setItem("auth_expires_at", expiresAt);
};

const clearClientSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("role");
  localStorage.removeItem("auth_expires_at");
};

const isClientSessionExpired = () => {
  const raw = localStorage.getItem("auth_expires_at");
  if (!raw) return false;
  const expiresAt = Number(raw);
  return Number.isFinite(expiresAt) && Date.now() > expiresAt;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [role, setRole] = useState(localStorage.getItem("role"));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      if (isClientSessionExpired()) {
        clearClientSession();
        setToken(null);
        setUser(null);
        setRole(null);
        setLoading(false);
        return;
      }

      try {
        // Works via either 1-day HTTP-only cookie or stored Bearer token
        const response = await api.get("/auth/me");
        if (response.data) {
          setUser(response.data);
          setRole(response.data.role);
          setClientSession(localStorage.getItem("token"), response.data);
        } else {
          clearClientSession();
          setToken(null);
          setUser(null);
          setRole(null);
        }
      } catch {
        clearClientSession();
        setToken(null);
        setUser(null);
        setRole(null);
      }
      setLoading(false);
    };
    checkAuth();

    const handleRefreshUser = async () => {
      if (isClientSessionExpired()) return;
      try {
        const response = await api.get("/auth/me");
        if (response.data) {
          setUser(response.data);
          setRole(response.data.role);
          localStorage.setItem("user", JSON.stringify(response.data));
        }
      } catch {
        // Ignore transient background refresh errors
      }
    };

    window.addEventListener("carenova:refresh-user", handleRefreshUser);
    return () => window.removeEventListener("carenova:refresh-user", handleRefreshUser);
  }, []);

  const signUp = async (email, password, fullName, profileImage = null) => {
    try {
      let data;

      if (profileImage instanceof File) {
        data = new FormData();
        data.append("email", email.trim().toLowerCase());
        data.append("password", password);
        data.append("fullName", fullName);
        data.append("role", "patient");
        data.append("avatar", profileImage);
      } else {
        data = { email: email.trim().toLowerCase(), password, fullName, role: "patient" };
      }

      const response = await api.post("/auth/register", data);
      const { token: newToken, ...userData } = response.data;

      setClientSession(newToken, userData);
      setToken(newToken);
      setUser(userData);
      setRole(userData.role);
    } catch (error) {
      throw typeof error === "string" ? error : error.response?.data?.message || "Sign up failed";
    }
  };

  const signIn = async (email, password) => {
    try {
      const response = await api.post("/auth/login", { email, password });
      const { token: newToken, ...userData } = response.data;

      setClientSession(newToken, userData);
      setToken(newToken);
      setUser(userData);
      setRole(userData.role);
      return userData;
    } catch (error) {
      throw error.response?.data?.message || "Sign in failed";
    }
  };

  const signOut = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Clear local session even if server is unreachable
    }
    clearClientSession();
    setToken(null);
    setUser(null);
    setRole(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, token, role, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
