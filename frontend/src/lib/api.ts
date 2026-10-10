const API = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

export type User = { id: number; email: string; role: string };

export function getToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem("token");
}

export function clearToken() {
  localStorage.removeItem("token");
}

export function logout() {
  clearToken();
  window.location.href = "/";
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API}${path}`, { ...options, headers });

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
  const data = await api<{ access_token: string }>("/auth/login", {
    method: "POST",
    body,
  });
  localStorage.setItem("token", data.access_token);
}