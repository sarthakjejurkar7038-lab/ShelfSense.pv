const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type User = { id: number; email: string; role: string };

export function getToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem("token");
}

function getRefresh(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem("refresh");
}

function saveTokens(access: string, refresh: string) {
  localStorage.setItem("token", access);
  localStorage.setItem("refresh", refresh);
}

export function clearToken() {
  localStorage.removeItem("token");
  localStorage.removeItem("refresh");
}

export function logout() {
  const refresh = getRefresh();
  if (refresh) {
    fetch(`${API}/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
      keepalive: true,
    }).catch(() => {});
  }
  clearToken();
  window.location.href = "/";
}

let refreshing: Promise<boolean> | null = null;

async function doRefresh(refresh: string): Promise<boolean> {
  try {
    const res = await fetch(`${API}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    saveTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
}

// Several requests can fail at the same moment, so they all share one refresh.
function refreshSession(): Promise<boolean> {
  const refresh = getRefresh();
  if (!refresh) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = doRefresh(refresh).finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
  retried = false
): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API}${path}`, { ...options, headers });

  const skipRefresh = path === "/auth/login" || path === "/auth/refresh";
  if (res.status === 401 && !retried && !skipRefresh && (await refreshSession())) {
    return api<T>(path, options, true);
  }

  if (!res.ok) {
    let message = "Something went wrong";
    try {
      const data = await res.json();
      if (typeof data.detail === "string") message = data.detail;
      else if (Array.isArray(data.detail)) {
        message = data.detail.map((d: { msg: string }) => d.msg).join(", ");
      }
    } catch {
      // keep the default message
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function login(email: string, password: string) {
  clearToken();
  const body = new URLSearchParams({ username: email, password });
  const data = await api<{ access_token: string; refresh_token: string }>(
    "/auth/login",
    { method: "POST", body }
  );
  saveTokens(data.access_token, data.refresh_token);
}