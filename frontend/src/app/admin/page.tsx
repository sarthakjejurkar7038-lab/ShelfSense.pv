"use client";

import { useEffect, useState } from "react";
import { api, logout } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";

type Store = {
  id: number;
  name: string;
  address: string;
  pincode: string;
  status: string;
};

export default function AdminPage() {
  const user = useRequireRole("admin");
  const [status, setStatus] = useState("pending");
  const [stores, setStores] = useState<Store[]>([]);
  const [err, setErr] = useState("");

  async function load() {
    try {
      setErr("");
      setStores(await api<Store[]>(`/admin/stores?status=${status}`));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, status]);

  async function act(id: number, action: "approve" | "suspend") {
    try {
      await api(`/admin/stores/${id}/${action}`, { method: "POST" });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  if (!user) return <p className="p-6">Loading...</p>;

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow-sm p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-green-700">ShelfSense · Admin</h1>
        <div className="text-sm">
          {user.email}{" "}
          <button onClick={logout} className="ml-2 text-green-700 underline">Log out</button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 space-y-4">
        {err && <p className="bg-red-100 text-red-700 rounded-lg p-3">{err}</p>}

        <label className="text-sm">
          Show stores that are:{" "}
          <select value={status} onChange={(e) => setStatus(e.target.value)}
            className="border rounded px-2 py-1">
            <option value="pending">pending</option>
            <option value="approved">approved</option>
            <option value="suspended">suspended</option>
          </select>
        </label>

        {stores.length === 0 && <p className="text-gray-500">No stores in this list.</p>}
        {stores.map((s) => (
          <div key={s.id} className="bg-white rounded-xl shadow p-4 flex items-center justify-between">
            <div>
              <p className="font-semibold">{s.name}</p>
              <p className="text-sm text-gray-600">{s.address} · {s.pincode}</p>
            </div>
            <div className="flex gap-2">
              {s.status !== "approved" && (
                <button onClick={() => act(s.id, "approve")}
                  className="bg-green-600 text-white rounded px-3 py-1">Approve</button>
              )}
              {s.status !== "suspended" && (
                <button onClick={() => act(s.id, "suspend")}
                  className="border border-red-600 text-red-600 rounded px-3 py-1">Suspend</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}