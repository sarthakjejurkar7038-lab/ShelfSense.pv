"use client";

import { useEffect, useState } from "react";
import { api, logout } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";
import NotificationBell from "@/components/NotificationBell";

type Store = {
  id: number;
  name: string;
  address: string;
  pincode: string;
  status: string;
};

type Report = {
  id: number;
  order_id: number;
  product_name: string;
  reason: string;
  details: string | null;
  status: string;
  admin_note: string | null;
  store_name: string;
  customer_email: string;
};

const REASON_LABEL: Record<string, string> = {
  expired_or_spoiled: "Expired or spoiled",
  wrong_product: "Wrong product",
  wrong_quantity: "Wrong quantity",
  other: "Something else",
};

export default function AdminPage() {
  const user = useRequireRole("admin");
  const [tab, setTab] = useState<"stores" | "reports">("stores");
  const [storeStatus, setStoreStatus] = useState("pending");
  const [reportStatus, setReportStatus] = useState("open");
  const [stores, setStores] = useState<Store[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [err, setErr] = useState("");

  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Something went wrong");

  async function load() {
    setErr("");
    try {
      if (tab === "stores") {
        setStores(await api<Store[]>(`/admin/stores?status=${storeStatus}`));
      } else {
        setReports(await api<Report[]>(`/admin/reports?status=${reportStatus}`));
      }
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    if (user) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, tab, storeStatus, reportStatus]);

  async function storeAction(id: number, action: "approve" | "suspend") {
    try {
      await api(`/admin/stores/${id}/${action}`, { method: "POST" });
      await load();
    } catch (e) {
      fail(e);
    }
  }

  async function reportAction(id: number, action: "resolve" | "dismiss") {
    try {
      await api(`/admin/reports/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ action, note: notes[id] || null }),
      });
      await load();
    } catch (e) {
      fail(e);
    }
  }

  if (!user) return <p className="p-6">Loading...</p>;

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow-sm p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-green-700">ShelfSense · Admin</h1>
        <div className="text-sm">
          <NotificationBell />
          {user.email}{" "}
          <button onClick={logout} className="ml-2 text-green-700 underline">Log out</button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 space-y-4">
        <div className="flex gap-2">
          {(["stores", "reports"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded px-4 py-1 ${
                tab === t ? "bg-green-600 text-white" : "border"
              }`}>
              {t === "stores" ? "Stores" : "Problem reports"}
            </button>
          ))}
        </div>

        {err && <p className="bg-red-100 text-red-700 rounded-lg p-3">{err}</p>}

        {tab === "stores" && (
          <>
            <label className="text-sm">
              Show stores that are:{" "}
              <select value={storeStatus} onChange={(e) => setStoreStatus(e.target.value)}
                className="border rounded px-2 py-1">
                <option value="pending">pending</option>
                <option value="approved">approved</option>
                <option value="suspended">suspended</option>
              </select>
            </label>
            {stores.length === 0 && <p className="text-gray-500">No stores in this list.</p>}
            {stores.map((s) => (
              <div key={s.id}
                className="bg-white rounded-xl shadow p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-gray-600">{s.address} · {s.pincode}</p>
                </div>
                <div className="flex gap-2">
                  {s.status !== "approved" && (
                    <button onClick={() => storeAction(s.id, "approve")}
                      className="bg-green-600 text-white rounded px-3 py-1">Approve</button>
                  )}
                  {s.status !== "suspended" && (
                    <button onClick={() => storeAction(s.id, "suspend")}
                      className="border border-red-600 text-red-600 rounded px-3 py-1">
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            ))}
          </>
        )}

        {tab === "reports" && (
          <>
            <label className="text-sm">
              Show reports that are:{" "}
              <select value={reportStatus} onChange={(e) => setReportStatus(e.target.value)}
                className="border rounded px-2 py-1">
                <option value="open">open</option>
                <option value="resolved">resolved</option>
                <option value="dismissed">dismissed</option>
              </select>
            </label>
            {reports.length === 0 && <p className="text-gray-500">No reports in this list.</p>}
            {reports.map((r) => (
              <div key={r.id} className="bg-white rounded-xl shadow p-4 space-y-2">
                <p className="font-semibold">
                  {REASON_LABEL[r.reason] ?? r.reason} · {r.product_name}
                </p>
                <p className="text-sm text-gray-600">
                  Store: {r.store_name} · Reported by: {r.customer_email} · Order #{r.order_id}
                </p>
                {r.details && <p className="text-sm">{r.details}</p>}
                {r.status === "open" ? (
                  <>
                    <input placeholder="Note for the customer and store (optional)"
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                      className="w-full border rounded px-3 py-1 text-sm" />
                    <div className="flex gap-2">
                      <button onClick={() => reportAction(r.id, "resolve")}
                        className="bg-green-600 text-white rounded px-3 py-1 text-sm">
                        Mark resolved
                      </button>
                      <button onClick={() => reportAction(r.id, "dismiss")}
                        className="border rounded px-3 py-1 text-sm">
                        Dismiss
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-500">
                    {r.status}{r.admin_note ? `: ${r.admin_note}` : ""}
                  </p>
                )}
              </div>
            ))}
          </>
        )}
      </div>
    </main>
  );
}