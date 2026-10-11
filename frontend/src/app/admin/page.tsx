"use client";

import { Flag, Store as StoreIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";
import AppShell, { type Tab } from "@/components/AppShell";
import { Alert, Badge, Empty, PageLoading, statusLabel, statusTone } from "@/components/ui";

type Store = {
  id: number;
  name: string;
  address: string;
  pincode: string;
  status: string;
  gst_number: string | null;
  fssai_number: string | null;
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

  if (!user) return <PageLoading />;

  const tabs: Tab[] = [
    { id: "stores", label: "Stores", icon: StoreIcon },
    { id: "reports", label: "Problem reports", icon: Flag },
  ];

  return (
    <AppShell
      role="Admin"
      email={user.email}
      tabs={tabs}
      active={tab}
      onTab={(t) => setTab(t as "stores" | "reports")}
    >
      {err && <Alert kind="error">{err}</Alert>}

      {tab === "stores" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Stores</h1>
            <label className="text-sm text-gray-700">
              Show{" "}
              <select value={storeStatus} onChange={(e) => setStoreStatus(e.target.value)} className="input inline-block w-auto">
                <option value="pending">Waiting for approval</option>
                <option value="approved">Approved</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
          </div>
          {stores.length === 0 && <Empty title="No stores in this list" />}
          <div className="grid gap-3 md:grid-cols-2">
            {stores.map((s) => (
              <article key={s.id} className="panel p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold">{s.name}</h2>
                    <p className="text-sm text-gray-600">{s.address}</p>
                    <p className="text-sm text-gray-500">PIN {s.pincode}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      GST {s.gst_number ?? "not given"}, FSSAI {s.fssai_number ?? "not given"}
                    </p>
                  </div>
                  <Badge tone={statusTone(s.status)}>{statusLabel(s.status)}</Badge>
                </div>
                <div className="mt-4 flex gap-2">
                  {s.status !== "approved" && (
                    <button onClick={() => storeAction(s.id, "approve")} className="btn btn-primary btn-sm">Approve</button>
                  )}
                  {s.status !== "suspended" && (
                    <button onClick={() => storeAction(s.id, "suspend")} className="btn btn-danger btn-sm">Suspend</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "reports" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold">Problem reports</h1>
            <label className="text-sm text-gray-700">
              Show{" "}
              <select value={reportStatus} onChange={(e) => setReportStatus(e.target.value)} className="input inline-block w-auto">
                <option value="open">Open</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </label>
          </div>
          {reports.length === 0 && <Empty title="No reports in this list" />}
          <div className="grid gap-3 md:grid-cols-2">
            {reports.map((r) => (
              <article key={r.id} className="panel p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold">{REASON_LABEL[r.reason] ?? r.reason}</h2>
                    <p className="text-sm text-gray-600">{r.product_name}, order #{r.order_id}</p>
                  </div>
                  <Badge tone={statusTone(r.status)}>{statusLabel(r.status)}</Badge>
                </div>
                <p className="mt-2 text-sm text-gray-600">Store: {r.store_name}</p>
                <p className="text-sm text-gray-600">Reported by: {r.customer_email}</p>
                {r.details && <p className="mt-2 text-sm">{r.details}</p>}
                {r.status === "open" ? (
                  <div className="mt-3 space-y-2">
                    <input
                      placeholder="Note for the customer and the store (optional)"
                      value={notes[r.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })}
                      className="input"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => reportAction(r.id, "resolve")} className="btn btn-primary btn-sm">Mark resolved</button>
                      <button onClick={() => reportAction(r.id, "dismiss")} className="btn btn-outline btn-sm">Dismiss</button>
                    </div>
                  </div>
                ) : (
                  r.admin_note && <p className="mt-2 text-sm text-gray-500">Admin note: {r.admin_note}</p>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </AppShell>
  );
}