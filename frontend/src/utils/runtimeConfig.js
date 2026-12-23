const isLocalHostname = (hostname = "") =>
  hostname === "localhost" ||
  hostname === "127.0.0.1" ||
  hostname === "0.0.0.0" ||
  hostname === "::1";

const isLocalUrl = (value = "") =>
  /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?/i.test(value);

const cleanEnvUrl = (raw) => {
  let val = (raw || "").trim();
  if (val.includes("VITE_API_URL=")) {
    val = val.split("VITE_API_URL=").pop().trim();
  }
  return val.replace(/\/+$/, "");
};

const resolveApiBaseUrl = () => {
  const envUrl = cleanEnvUrl(import.meta.env.VITE_API_URL);

  if (typeof window !== "undefined") {
    const { origin, hostname, port } = window.location;
    const runningLocally = isLocalHostname(hostname);

    // Prevent built/deployed apps from calling localhost when served from another origin/host
    if (!envUrl || isLocalUrl(envUrl)) {
      return runningLocally && port === "5173"
        ? envUrl || "http://localhost:5000/api"
        : `${origin}/api`;
    }

    if (envUrl.startsWith("/")) {
      return `${origin}${envUrl}`;
    }
  }

  return envUrl || "http://localhost:5000/api";
};

const resolveSocketBaseUrl = () => {
  const apiUrl = resolveApiBaseUrl();
  const stripped = apiUrl.replace(/\/api\/?$/, "");
  if (stripped) return stripped;
  return typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:5000";
};

export const API_BASE_URL = resolveApiBaseUrl();
export const SOCKET_BASE_URL = resolveSocketBaseUrl();
