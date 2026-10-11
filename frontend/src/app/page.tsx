"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, login, User } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"customer" | "merchant">("customer");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password, role }),
        });
      }
      await login(email, password);
      const me = await api<User>("/auth/me");
      if (me.role === "merchant") router.push("/merchant");
      else if (me.role === "customer") router.push("/customer");
      else router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-green-50 text-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6">
        <h1 className="text-3xl font-bold text-green-700">ShelfSense</h1>
        <p className="text-sm text-gray-600 mb-6">
          Good food, fair prices, less waste.
        </p>

        <form onSubmit={submit} className="space-y-3">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Password (8+ characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          />
          {mode === "register" && (
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "customer" | "merchant")}
              className="w-full border rounded-lg px-3 py-2"
            >
              <option value="customer">I am a customer</option>
              <option value="merchant">I am a store owner</option>
            </select>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            disabled={loading}
            className="w-full bg-green-600 text-white rounded-lg py-2 font-semibold disabled:opacity-50"
          >
            {loading ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>
        {mode === "login" && (
          <p className="mt-3 text-sm">
            <Link href="/forgot" className="text-green-700 underline">
              Forgot password?
            </Link>
          </p>
        )}

        <button
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
          className="mt-4 text-sm text-green-700 underline"
        >
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </button>
      </div>
    </main>
  );
}