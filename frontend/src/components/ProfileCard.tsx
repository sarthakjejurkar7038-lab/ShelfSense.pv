"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Profile = {
  email: string;
  name: string | null;
  phone: string | null;
  pincode: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

export default function ProfileCard({
  onLocation,
}: {
  onLocation: (lat: string, lng: string) => void;
}) {
  const [form, setForm] = useState({
    name: "", phone: "", pincode: "", city: "", latitude: "", longitude: "",
  });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    api<Profile>("/profile")
      .then((p) => {
        setForm({
          name: p.name ?? "",
          phone: p.phone ?? "",
          pincode: p.pincode ?? "",
          city: p.city ?? "",
          latitude: p.latitude?.toString() ?? "",
          longitude: p.longitude?.toString() ?? "",
        });
        if (p.latitude !== null && p.longitude !== null) {
          onLocation(String(p.latitude), String(p.longitude));
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function fillLocation() {
    setErr("");
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setForm((f) => ({
          ...f,
          latitude: p.coords.latitude.toFixed(5),
          longitude: p.coords.longitude.toFixed(5),
        })),
      () => setErr("Could not get your location. Type it in instead.")
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api("/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: form.name || null,
          phone: form.phone || null,
          pincode: form.pincode || null,
          city: form.city || null,
          latitude: form.latitude ? Number(form.latitude) : null,
          longitude: form.longitude ? Number(form.longitude) : null,
        }),
      });
      setMsg("Profile saved.");
      if (form.latitude && form.longitude) onLocation(form.latitude, form.longitude);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Something went wrong");
    }
  }

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <details>
        <summary className="font-semibold cursor-pointer">My profile and saved location</summary>
        {msg && <p className="mt-3 text-sm bg-green-100 text-green-800 rounded p-2">{msg}</p>}
        {err && <p className="mt-3 text-sm bg-red-100 text-red-700 rounded p-2">{err}</p>}
        <form onSubmit={save} className="grid gap-2 sm:grid-cols-2 mt-3">
          <input placeholder="Your name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="border rounded px-3 py-2" />
          <div className="flex items-center border rounded px-3 py-2">
            <span className="text-gray-500 mr-2">+91</span>
            <input placeholder="10-digit mobile" inputMode="numeric" maxLength={10}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full outline-none" />
          </div>
          <input placeholder="PIN code" inputMode="numeric" maxLength={6} value={form.pincode}
            onChange={(e) => setForm({ ...form, pincode: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="City" value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="Latitude" value={form.latitude}
            onChange={(e) => setForm({ ...form, latitude: e.target.value })}
            className="border rounded px-3 py-2" />
          <input placeholder="Longitude" value={form.longitude}
            onChange={(e) => setForm({ ...form, longitude: e.target.value })}
            className="border rounded px-3 py-2" />
          <button type="button" onClick={fillLocation} className="border rounded px-3 py-2">
            Use my current location
          </button>
          <button className="bg-green-600 text-white rounded-lg py-2 font-semibold">
            Save profile
          </button>
        </form>
      </details>
    </section>
  );
}