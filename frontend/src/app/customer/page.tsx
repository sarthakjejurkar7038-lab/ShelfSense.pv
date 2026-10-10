"use client";

import { useEffect, useState } from "react";
import { api, logout } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";

type Deal = {
  deal_id: number;
  product_name: string;
  brand: string | null;
  category: string;
  unit: string;
  mrp: string;
  deal_price: string;
  discount_pct: number;
  quantity_available: number;
  expiry_date: string;
  days_left: number;
  store_name: string;
  store_address: string;
  distance_km: number;
};

type Order = {
  id: number;
  store_name: string;
  store_address: string;
  product_name: string;
  quantity: number;
  total: string;
  status: string;
  pickup_code: string | null;
  expires_at: string;
};

export default function CustomerPage() {
  const user = useRequireRole("customer");
  const [lat, setLat] = useState("18.53");
  const [lng, setLng] = useState("73.86");
  const [radius, setRadius] = useState("5");
  const [deals, setDeals] = useState<Deal[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Something went wrong");

  async function loadDeals() {
    try {
      setDeals(await api<Deal[]>(`/deals/nearby?lat=${lat}&lng=${lng}&radius_km=${radius}`));
    } catch (e) {
      fail(e);
    }
  }

  async function loadOrders() {
    try {
      setOrders(await api<Order[]>("/orders/mine"));
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    if (user) {
      loadDeals();
      loadOrders();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function findMe() {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLat(p.coords.latitude.toFixed(5));
        setLng(p.coords.longitude.toFixed(5));
      },
      () => setErr("Could not get your location. Type it in instead.")
    );
  }

  async function reserve(deal: Deal) {
    setErr("");
    setMsg("");
    try {
      const order = await api<Order>("/orders", {
        method: "POST",
        body: JSON.stringify({ deal_id: deal.deal_id, quantity: qty[deal.deal_id] ?? 1 }),
      });
      setMsg(`Reserved! Show code ${order.pickup_code} at ${order.store_name} within 2 hours.`);
      await Promise.all([loadDeals(), loadOrders()]);
    } catch (e) {
      fail(e);
    }
  }

  async function cancel(id: number) {
    setErr("");
    setMsg("");
    try {
      await api(`/orders/${id}/cancel`, { method: "POST" });
      await Promise.all([loadDeals(), loadOrders()]);
    } catch (e) {
      fail(e);
    }
  }

  if (!user) return <p className="p-6">Loading...</p>;

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-white shadow-sm p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-green-700">ShelfSense</h1>
        <div className="text-sm">
          {user.email}{" "}
          <button onClick={logout} className="ml-2 text-green-700 underline">
            Log out
          </button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto p-4 space-y-6">
        {msg && <p className="bg-green-100 text-green-800 rounded-lg p-3">{msg}</p>}
        {err && <p className="bg-red-100 text-red-700 rounded-lg p-3">{err}</p>}

        <section className="bg-white rounded-xl shadow p-4">
          <h2 className="font-semibold mb-3">Where are you?</h2>
          <div className="flex flex-wrap gap-2 items-end">
            <label className="text-sm">
              Latitude
              <input value={lat} onChange={(e) => setLat(e.target.value)}
                className="block border rounded px-2 py-1 w-28" />
            </label>
            <label className="text-sm">
              Longitude
              <input value={lng} onChange={(e) => setLng(e.target.value)}
                className="block border rounded px-2 py-1 w-28" />
            </label>
            <label className="text-sm">
              Radius (km)
              <input value={radius} onChange={(e) => setRadius(e.target.value)}
                className="block border rounded px-2 py-1 w-20" />
            </label>
            <button onClick={findMe} className="border rounded px-3 py-1">Use my location</button>
            <button onClick={loadDeals} className="bg-green-600 text-white rounded px-3 py-1">
              Find deals
            </button>
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">Deals near you</h2>
          {deals.length === 0 && <p className="text-gray-500">No deals found nearby right now.</p>}
          <div className="space-y-3">
            {deals.map((d) => (
              <div key={d.deal_id} className="bg-white rounded-xl shadow p-4">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-semibold">
                      {d.product_name} <span className="text-gray-500 font-normal">({d.unit})</span>
                    </p>
                    <p className="text-sm text-gray-600">
                      {d.store_name} · {d.distance_km} km · {d.store_address}
                    </p>
                    <p className="text-sm text-red-600">
                      Expires {d.expiry_date} ({d.days_left} day{d.days_left === 1 ? "" : "s"} left)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-green-700">₹{Number(d.deal_price).toFixed(2)}</p>
                    <p className="text-sm text-gray-500 line-through">₹{Number(d.mrp).toFixed(2)}</p>
                    <p className="text-sm font-semibold">{d.discount_pct}% off</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span className="text-sm text-gray-600">{d.quantity_available} left</span>
                  <input
                    type="number" min={1} max={Math.min(10, d.quantity_available)}
                    value={qty[d.deal_id] ?? 1}
                    onChange={(e) => setQty({ ...qty, [d.deal_id]: Number(e.target.value) })}
                    className="border rounded px-2 py-1 w-16"
                  />
                  <button onClick={() => reserve(d)}
                    className="bg-green-600 text-white rounded-lg px-4 py-1 font-semibold">
                    Reserve
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="font-semibold mb-3">My orders</h2>
          {orders.length === 0 && <p className="text-gray-500">No orders yet.</p>}
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o.id} className="bg-white rounded-xl shadow p-4">
                <div className="flex justify-between">
                  <p className="font-semibold">{o.quantity} × {o.product_name}</p>
                  <span className="text-sm rounded-full bg-gray-100 px-2 py-0.5">{o.status}</span>
                </div>
                <p className="text-sm text-gray-600">{o.store_name} · {o.store_address}</p>
                <p className="text-sm">Pay at store: ₹{Number(o.total).toFixed(2)}</p>
                {o.status === "reserved" && o.pickup_code && (
                  <div className="mt-2 flex items-center justify-between">
                    <p>
                      Pickup code:{" "}
                      <span className="font-mono text-2xl font-bold tracking-widest">{o.pickup_code}</span>
                    </p>
                    <button onClick={() => cancel(o.id)} className="text-red-600 underline text-sm">
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}