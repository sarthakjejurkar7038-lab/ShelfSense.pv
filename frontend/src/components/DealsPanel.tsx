"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Batch = {
  id: number;
  product_name: string;
  quantity_available: number;
  expiry_date: string;
  days_left: number;
  status: string;
  listable: boolean;
  list_note: string | null;
};

type Deal = {
  id: number;
  batch_id: number;
  product_name: string;
  mrp: string;
  deal_price: string;
  discount_pct: number;
  quantity_limit: number;
  status: string;
  expiry_date: string;
  days_left: number;
  below_cost: boolean;
  ends_at: string | null;
  hidden_reason: string | null;
};

type Suggestion = {
  batch_id: number;
  status: string;
  suggested_discount_pct: number;
  mrp: string;
  suggested_price: string;
  warning: string | null;
};

const COLORS: Record<string, string> = {
  URGENT: "bg-red-100 text-red-700",
  DISCOUNT: "bg-orange-100 text-orange-700",
  WATCH: "bg-yellow-100 text-yellow-800",
};

export default function DealsPanel({
  storeId,
  refreshKey,
  onChanged,
}: {
  storeId: number;
  refreshKey: number;
  onChanged: () => void;
}) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const [sugg, setSugg] = useState<Suggestion | null>(null);
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const [hours, setHours] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fail = (e: unknown) =>
    setErr(e instanceof Error ? e.message : "Something went wrong");

  async function load() {
    try {
      const [b, d] = await Promise.all([
        api<Batch[]>(`/batches?store_id=${storeId}`),
        api<Deal[]>(`/deals/mine?store_id=${storeId}`),
      ]);
      setBatches(b);
      setDeals(d);
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, refreshKey]);

  const activeBatchIds = deals.filter((d) => d.status === "active").map((d) => d.batch_id);
  const candidates = batches.filter(
    (b) =>
      ["URGENT", "DISCOUNT", "WATCH"].includes(b.status) &&
      b.quantity_available > 0 &&
      b.listable &&
      !activeBatchIds.includes(b.id)
  );
  const blocked = batches.filter(
    (b) =>
      ["URGENT", "DISCOUNT"].includes(b.status) &&
      b.quantity_available > 0 &&
      !b.listable
  );

  async function startDeal(b: Batch) {
    setErr("");
    setMsg("");
    try {
      const s = await api<Suggestion>(`/deals/suggestion?batch_id=${b.id}`);
      const mrp = Number(s.mrp);
      const suggested =
        s.suggested_discount_pct > 0 ? Number(s.suggested_price) : mrp * 0.9;
      setSugg(s);
      setOpenId(b.id);
      setPrice(suggested.toFixed(2));
      setQty(String(b.quantity_available));
      setHours("");
    } catch (e) {
      fail(e);
    }
  }

  async function confirmDeal(e: React.FormEvent) {
    e.preventDefault();
    if (openId === null) return;
    setErr("");
    setMsg("");
    try {
      await api("/deals", {
        method: "POST",
        body: JSON.stringify({
          batch_id: openId,
          deal_price: Number(price),
          quantity_limit: Number(qty),
          duration_hours: hours ? Number(hours) : null,
        }),
      });
      setMsg("Deal created. Customers nearby can see it once your store is approved.");
      setOpenId(null);
      setSugg(null);
      await load();
      onChanged();
    } catch (e2) {
      fail(e2);
    }
  }

  async function stopDeal(id: number) {
    setErr("");
    setMsg("");
    try {
      await api(`/deals/${id}/stop`, { method: "POST" });
      await load();
      onChanged();
    } catch (e) {
      fail(e);
    }
  }

  return (
    <section className="panel p-4 sm:p-5">
      <h2 className="font-semibold mb-3">Deals</h2>
      {msg && <p className="bg-green-100 text-green-800 rounded-lg p-2 mb-3 text-sm">{msg}</p>}
      {err && <p className="bg-red-100 text-red-700 rounded-lg p-2 mb-3 text-sm">{err}</p>}

      <p className="text-sm font-medium mb-2">Stock that needs action</p>
      {candidates.length === 0 && (
        <p className="text-sm text-gray-500 mb-3">
          Nothing at risk without a deal. Items show here when they reach the WATCH, DISCOUNT or URGENT stage.
        </p>
      )}
      <div className="space-y-2 mb-4">
        {candidates.map((b) => (
          <div key={b.id} className="flex items-center justify-between border rounded-lg p-2 text-sm">
            <div>
              <p className="font-medium">{b.product_name}</p>
              <p className="text-gray-600">
                {b.quantity_available} units · expires {b.expiry_date} ({b.days_left} days)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs ${COLORS[b.status]}`}>{b.status}</span>
              <button onClick={() => startDeal(b)}
                className="bg-green-600 text-white rounded px-3 py-1">
                Make deal
              </button>
            </div>
          </div>
        ))}
      </div>
            {blocked.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Too close to the date for the marketplace</p>
          <p className="mt-1">
            Sell these in your store, return them to the supplier, or donate them.
          </p>
          <ul className="mt-2 space-y-1">
            {blocked.map((b) => (
              <li key={b.id}>
                {b.product_name}: {b.quantity_available} units, {b.days_left} days left
              </li>
            ))}
          </ul>
        </div>
      )}

      {openId !== null && sugg && (
        <form onSubmit={confirmDeal} className="border-2 border-green-600 rounded-lg p-3 mb-4 space-y-2">
          <p className="font-medium">New deal</p>
          <p className="text-sm text-gray-600">
            MRP ₹{Number(sugg.mrp).toFixed(2)}. Suggested discount: {sugg.suggested_discount_pct}%.
            You decide the final price.
          </p>
          {sugg.warning && <p className="text-sm text-orange-700">{sugg.warning}</p>}
                    <label className="text-sm block">
            Deal length
            <select value={hours} onChange={(e) => setHours(e.target.value)}
              className="block border rounded px-2 py-1">
              <option value="">Until sold out or stopped</option>
              <option value="2">2 hours (flash sale)</option>
              <option value="6">6 hours</option>
              <option value="24">24 hours</option>
              <option value="48">48 hours</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">
              Deal price (₹)
              <input required type="number" min="0.01" step="0.01" value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="block border rounded px-2 py-1 w-32" />
            </label>
            <label className="text-sm">
              Units for the deal
              <input required type="number" min="1" value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="block border rounded px-2 py-1 w-32" />
            </label>
          </div>
          <div className="flex gap-2">
            <button className="bg-green-600 text-white rounded px-4 py-1 font-semibold">
              Publish deal
            </button>
            <button type="button" onClick={() => { setOpenId(null); setSugg(null); }}
              className="border rounded px-4 py-1">
              Cancel
            </button>
          </div>
        </form>
      )}

      <p className="text-sm font-medium mb-2">My deals</p>
      {deals.length === 0 && <p className="text-sm text-gray-500">No deals yet.</p>}
      {deals.map((d) => (
        <div key={d.id} className="flex items-center justify-between border-t py-2 text-sm">
          <div>
            <p className="font-medium">{d.product_name}</p>
            <p className="text-gray-600">
              ₹{Number(d.deal_price).toFixed(2)} (MRP ₹{Number(d.mrp).toFixed(2)}, {d.discount_pct}% off)
              · {d.quantity_limit} units left
            </p>
            {d.below_cost && <p className="text-orange-700">Below your cost price</p>}
            {d.status === "active" && d.hidden_reason && (
              <p className="text-amber-700">Hidden from shoppers: {d.hidden_reason}</p>
            )}
                        {d.ends_at && d.status === "active" && (
              <p className="text-gray-600">
                Ends {new Date(d.ends_at).toLocaleString("en-IN")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{d.status}</span>
            {d.status === "active" && (
              <button onClick={() => stopDeal(d.id)} className="text-red-600 underline">
                Stop
              </button>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}