

"use client";
import ReviewsPanel from "@/components/ReviewsPanel";
import Impact from "@/components/Impact";
import NotificationBell from "@/components/NotificationBell";
import StoreSettings from "@/components/StoreSettings";
import MerchantTools from "@/components/MerchantTools";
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

type Dashboard = {
  counts: Record<string, number>;
  value_at_risk_rs: number;
  expired_value_rs: number;
};

type Batch = {
  id: number;
  product_name: string;
  category: string;
  batch_no: string | null;
  quantity_available: number;
  expiry_date: string;
  days_left: number;
  status: string;
};

type StoreOrder = {
  id: number;
  product_name: string;
  quantity: number;
  total: string;
  status: string;
};

const COLORS: Record<string, string> = {
  URGENT: "bg-red-100 text-red-700",
  DISCOUNT: "bg-orange-100 text-orange-700",
  WATCH: "bg-yellow-100 text-yellow-800",
  NORMAL: "bg-green-100 text-green-700",
  EXPIRED: "bg-gray-200 text-gray-600",
};

export default function MerchantPage() {
  const user = useRequireRole("merchant");
  const [loaded, setLoaded] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [form, setForm] = useState({
    name: "", address: "", pincode: "", latitude: "", longitude: "",
  });

  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Something went wrong");

  async function loadAll() {
    try {
      const stores = await api<Store[]>("/stores/mine");
      setLoaded(true);
      if (stores.length === 0) {
        setStore(null);
        return;
      }
      const s = stores[0];
      setStore(s);
      const [d, b, o] = await Promise.all([
        api<Dashboard>(`/dashboard/merchant?store_id=${s.id}`),
        api<Batch[]>(`/batches?store_id=${s.id}`),
        api<StoreOrder[]>(`/orders/store?store_id=${s.id}`),
      ]);
      setDash(d);
      setBatches(b);
      setOrders(o);
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    if (user) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function createStore(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    try {
      await api("/stores", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          address: form.address,
          pincode: form.pincode,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
        }),
      });
      await loadAll();
    } catch (e2) {
      fail(e2);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setErr("");
    setMsg("");
    try {
      const o = await api<StoreOrder>("/orders/verify-pickup", {
        method: "POST",
        body: JSON.stringify({ store_id: store.id, code }),
      });
      setMsg(`Order #${o.id} completed: ${o.quantity} × ${o.product_name}, collect ₹${Number(o.total).toFixed(2)}.`);
      setCode("");
      await loadAll();
    } catch (e2) {
      fail(e2);
    }
  }

  if (!user || !loaded) return <p className="p-6">Loading...</p>;

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow-sm p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-green-700">ShelfSense · Store owner</h1>
        <div className="text-sm">
                      <NotificationBell />
          {user.email}{" "}
          <button onClick={logout} className="ml-2 text-green-700 underline">Log out</button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-4 space-y-6">
        {msg && <p className="bg-green-100 text-green-800 rounded-lg p-3">{msg}</p>}
        {err && <p className="bg-red-100 text-red-700 rounded-lg p-3">{err}</p>}

        {!store && (
          <section className="bg-white rounded-xl shadow p-4">
            <h2 className="font-semibold mb-3">Create your store</h2>
            <form onSubmit={createStore} className="grid gap-2 sm:grid-cols-2">
              <input required placeholder="Store name" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="border rounded px-3 py-2" />
              <input required placeholder="Pincode (6 digits)" value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className="border rounded px-3 py-2" />
              <input required placeholder="Address" value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="border rounded px-3 py-2 sm:col-span-2" />
              <input placeholder="Latitude (e.g. 18.52)" value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="border rounded px-3 py-2" />
              <input placeholder="Longitude (e.g. 73.85)" value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="border rounded px-3 py-2" />
              <button className="bg-green-600 text-white rounded-lg py-2 font-semibold sm:col-span-2">
                Create store
              </button>
            </form>
          </section>
        )}

        {store && (
          <>
            <section className="bg-white rounded-xl shadow p-4">
              <p className="font-semibold">{store.name}</p>
              <p className="text-sm text-gray-600">{store.address} · {store.pincode}</p>
              {store.status !== "approved" && (
                <p className="mt-2 text-sm bg-yellow-100 text-yellow-800 rounded p-2">
                  Your store is <b>{store.status}</b>. Customers can see your deals only after approval.
                </p>
              )}
            </section>

            {dash && (
              <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {["URGENT", "DISCOUNT", "WATCH", "NORMAL", "EXPIRED"].map((s) => (
                  <div key={s} className={`rounded-xl p-3 ${COLORS[s]}`}>
                    <p className="text-2xl font-bold">{dash.counts[s] ?? 0}</p>
                    <p className="text-xs">{s}</p>
                  </div>
                ))}
                <div className="col-span-2 sm:col-span-5 bg-white rounded-xl shadow p-4 flex flex-wrap gap-6">
                  <p>Value at risk: <b>₹{dash.value_at_risk_rs.toFixed(2)}</b></p>
                  <p>Expired stock value: <b>₹{dash.expired_value_rs.toFixed(2)}</b></p>
                </div>
              </section>
            )}

            <section className="bg-white rounded-xl shadow p-4">
              <h2 className="font-semibold mb-3">Verify pickup</h2>
              <form onSubmit={verify} className="flex gap-2">
                <input required pattern="\d{6}" maxLength={6} placeholder="6-digit code"
                  value={code} onChange={(e) => setCode(e.target.value)}
                  className="border rounded px-3 py-2 font-mono tracking-widest" />
                <button className="bg-green-600 text-white rounded-lg px-4 font-semibold">
                  Complete order
                </button>
              </form>
            </section>
            <Impact role="merchant" storeId={store.id}
              refreshKey={orders.filter((o) => o.status === "completed").length} />
            <StoreSettings storeId={store.id} onChanged={loadAll} />
            <ReviewsPanel storeId={store.id} />
            <MerchantTools storeId={store.id} onChanged={loadAll} />
            <section className="bg-white rounded-xl shadow p-4 overflow-x-auto">
              <h2 className="font-semibold mb-3">Stock and expiry</h2>
              {batches.length === 0 && (
                <p className="text-gray-500">
                  No stock yet. Add products and batches in the API docs for now. The form comes next.
                </p>
              )}
              {batches.length > 0 && (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500">
                      <th className="py-1">Product</th><th>Batch</th><th>Qty</th>
                      <th>Expiry</th><th>Days</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={b.id} className="border-t">
                        <td className="py-2">{b.product_name}
                          <span className="text-gray-500"> · {b.category}</span></td>
                        <td>{b.batch_no ?? "-"}</td>
                        <td>{b.quantity_available}</td>
                        <td>{b.expiry_date}</td>
                        <td>{b.days_left}</td>
                        <td>
                          <span className={`rounded-full px-2 py-0.5 text-xs ${COLORS[b.status]}`}>
                            {b.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="bg-white rounded-xl shadow p-4">
              <h2 className="font-semibold mb-3">Orders</h2>
              {orders.length === 0 && <p className="text-gray-500">No orders yet.</p>}
              {orders.map((o) => (
                <div key={o.id} className="flex justify-between border-t py-2 text-sm">
                  <span>#{o.id} · {o.quantity} × {o.product_name}</span>
                  <span>₹{Number(o.total).toFixed(2)} · {o.status}</span>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}