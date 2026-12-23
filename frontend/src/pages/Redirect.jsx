import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import HeartbeatLoader from "@/components/ui/HeartbeatLoader";

const sanitizeRelativePath = (candidate) => {
  if (typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (trimmed === "/redirect" || trimmed.startsWith("/redirect?")) return "/";
  return trimmed;
};

export default function Redirect() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, role, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    let stored = null;
    try {
      stored = sessionStorage.getItem("redirect");
      sessionStorage.removeItem("redirect");
      sessionStorage.removeItem("carenova_404_redirect_count");
    } catch {
      // Ignore storage access errors
    }

    const fromQuery = sanitizeRelativePath(searchParams.get("to"));
    let fromStorage = null;
    if (stored) {
      try {
        const parsed = new URL(stored, window.location.origin);
        if (parsed.origin === window.location.origin) {
          fromStorage = sanitizeRelativePath(`${parsed.pathname}${parsed.search}${parsed.hash}`);
        }
      } catch {
        fromStorage = sanitizeRelativePath(stored);
      }
    }

    const roleDefault = user
      ? role === "admin"
        ? "/admin"
        : role === "doctor"
          ? "/doctor"
          : "/patient"
      : "/";

    navigate(fromQuery || fromStorage || roleDefault, { replace: true });
  }, [loading, navigate, role, searchParams, user]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-3 p-6">
      <HeartbeatLoader />
      <p className="text-sm font-medium text-muted-foreground">Redirecting safely...</p>
    </div>
  );
}
