"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Store = {
  id: number;
  name: string;
  address: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  pickup_hours: string | null;
  gst_number: string | null;
  fssai_number: string | null;
  is_paused: boolean;
  status: string;
};

export default function StoreSettings({
  storeId,
  onChanged,
}: {
  storeId: number;
  onChanged: () => void;
}) {
  const [store, setStore] = useState<Store | null>(null);
  const [form, setForm] = useState({
    name: "", address: "", pincode: "", latitude: "", longitude: "",
    pickup_hours: "", gst_number: "", fssai_number: "",
  });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fail = (e: unknown) =>
    setErr(e instanceof Error ? e.message : "Something went wrong");

  async function load() {
    try {
      const stores = await api<Store[]>("/stores/mine");
      const s = stores.find((x) => x.id === storeId);
      if (!s) return;
      setStore(s);
      setForm({
        name: s.name,
        address: s.address,
        pincode: s.pincode,
        latitude: s.latitude?.toString() ?? "",
        longitude: s.longitude?.toString() ?? "",
        pickup_hours: s.pickup_hours ?? "",
        gst_number: s.gst_number ?? "",
        fssai_number: s.fssai_number ?? "",
      });
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api(`/stores/${storeId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: form.name,
          address: form.address,
          pincode: form.pincode,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
          pickup_hours: form.pickup_hours || null,
          gst_number: form.gst_number.trim().toUpperCase() || null,
          fssai_number: form.fssai_number.trim() || null,
        }),
      });
      setMsg("Store details saved.");
      await load();
      onChanged();
    } catch (e2) {
      fail(e2);
    }
  }

  async function togglePause() {
    if (!store) return;
    setErr("");
    setMsg("");
    try {
      await api(`/stores/${storeId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_paused: !store.is_paused }),
      });
      await load();
      onChanged();
    } catch (e) {
      fail(e);
    }
  }

  async function scan() {
    setErr("");
    setMsg("");
    try {
      const r = await api<{ message: string }>(`/alerts/expiry-scan?store_id=${storeId}`, {
        method: "POST",
      });
      setMsg(r.message);
    } catch (e) {
      fail(e);
    }
  }

  if (!store) return null;

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Store settings</h2>
        <div className="flex gap-2">
          <button onClick={scan} className="border rounded px-3 py-1 text-sm">
            Check expiry alerts
          </button>
          <button onClick={togglePause}
            className={`rounded px-3 py-1 text-sm ${
              store.is_paused ? "bg-green-600 text-white" : "border border-red-600 text-red-600"
            }`}>
            {store.is_paused ? "Reopen store" : "Pause store"}
          </button>
        </div>
      </div>

      {store.is_paused && (
        <p className="mt-2 text-sm bg-yellow-100 text-yellow-800 rounded p-2">
          Your store is paused. Customers cannot see or reserve your deals until you reopen it.
        </p>
      )}
      {msg && <p className="mt-2 text-sm bg-green-100 text-green-800 rounded p-2">{msg}</p>}
      {err && <p className="mt-2 text-sm bg-red-100 text-red-700 rounded p-2">{err}</p>}

      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-green-700">Edit store details</summary>
        <form onSubmit={save} className="grid gap-2 sm:grid-cols-2 mt-3">
          <input required placeholder="Store name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="border rounded px-3 py-2" />
          <input required placeholder="Pincode" value={form.pincode}
            onChange={(e) => setForm({ ...form, pincode: e.target.value })}
            className="border rounded px-3 py-2" />
          <input required placeholder="Address" value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="border rounded px-3 py-2 sm:col-span-2" />
          <input placeholder="Latitude" value={form.latitude}
            onChange={(e) => setForm({ ...form, latitude: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="Longitude" value={form.longitude}
            onChange={(e) => setForm({ ...form, longitude: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="Pickup hours (e.g. 9am - 9pm)" value={form.pickup_hours}
            onChange={(e) => setForm({ ...form, pickup_hours: e.target.value })}
            className="border rounded px-3 py-2 sm:col-span-2" />
          <input placeholder="GST number (optional, 15 characters)" maxLength={15}
            value={form.gst_number}
            onChange={(e) => setForm({ ...form, gst_number: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="FSSAI licence (optional, 14 digits)" maxLength={14}
            value={form.fssai_number}
            onChange={(e) => setForm({ ...form, fssai_number: e.target.value })}
            className="border rounded px-3 py-2" />
          <button className="bg-green-600 text-white rounded-lg py-2 font-semibold sm:col-span-2">
            Save changes
          </button>
        </form>
      </details>
    </section>
  );
}