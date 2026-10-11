"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";

export default function ResetPage() {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setErr("This link is not complete. Open the link from your email again.");
      return;
    }
    if (password !== again) {
      setErr("The two passwords are not the same.");
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setMsg(r.message);
      setPassword("");
      setAgain("");
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-green-50 text-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-bold text-green-700">Choose a new password</h1>
        <form onSubmit={submit} className="space-y-3 mt-4">
          <input type="password" required minLength={8} placeholder="New password (8+ characters)"
            value={password} onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg px-3 py-2" />
          <input type="password" required minLength={8} placeholder="Type it again"
            value={again} onChange={(e) => setAgain(e.target.value)}
            className="w-full border rounded-lg px-3 py-2" />
          {msg && <p className="text-sm text-green-700">{msg}</p>}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button disabled={busy}
            className="w-full bg-green-600 text-white rounded-lg py-2 font-semibold disabled:opacity-50">
            {busy ? "Please wait..." : "Change password"}
          </button>
        </form>
        <Link href="/" className="mt-4 inline-block text-sm text-green-700 underline">
          Go to log in
        </Link>
      </div>
    </main>
  );
}