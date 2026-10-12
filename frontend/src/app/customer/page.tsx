"use client";

import {
  Clock, Heart, MapPin, Minus, Plus, Search, ShoppingBag, Star, User as UserIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";
import AppShell, { type Tab } from "@/components/AppShell";
import Countdown from "@/components/Countdown";
import Impact from "@/components/Impact";
import OrderFeedback from "@/components/OrderFeedback";
import ProfileCard from "@/components/ProfileCard";
import {
  Alert, Badge, Empty, PageLoading, Section, expiryText, freshEdge, rupees,
  statusLabel, statusTone,
} from "@/components/ui";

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
  store_id: number;
  store_name: string;
  store_address: string;
  distance_km: number;
  pickup_hours: string | null;
  is_favorite: boolean;
  store_rating: number | null;
  store_rating_count: number;
  ends_at: string | null;
  date_type: string;
  lane: string;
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
  reviewed: boolean;
  reported: boolean;
  expires_at: string;
};

type Category = { id: number; name: string };
type FavStore = { id: number; name: string; address: string };
type Profile = { latitude: number | null; longitude: number | null };
type TabId = "deals" | "orders" | "account";

export default function CustomerPage() {
  const user = useRequireRole("customer");
  const [tab, setTab] = useState<TabId>("deals");
  const [lat, setLat] = useState("18.53");
  const [lng, setLng] = useState("73.86");
  const [radius, setRadius] = useState("5");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("distance");
  const [lane, setLane] = useState("regular");
  const [minDays, setMinDays] = useState("0");
  const [categories, setCategories] = useState<Category[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [favs, setFavs] = useState<FavStore[]>([]);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Something went wrong");

  async function loadDeals(at?: { lat: string; lng: string }, laneNow: string = lane) {
    setSearching(true);
    try {
      const params = new URLSearchParams({
        lat: at?.lat ?? lat,
        lng: at?.lng ?? lng,
        radius_km: radius,
        sort,
        lane: laneNow,
        min_days: minDays,
      });
      if (q.trim()) params.set("q", q.trim());
      if (category) params.set("category", category);
      setDeals(await api<Deal[]>(`/deals/nearby?${params.toString()}`));
    } catch (e) {
      fail(e);
    } finally {
      setSearching(false);
    }
  }

  async function loadOrders() {
    try {
      setOrders(await api<Order[]>("/orders/mine"));
    } catch (e) {
      fail(e);
    }
  }

  async function loadFavs() {
    try {
      setFavs(await api<FavStore[]>("/favorites"));
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    if (!user) return;
    api<Category[]>("/categories").then(setCategories).catch(fail);
    loadOrders();
    loadFavs();
    (async () => {
      let at: { lat: string; lng: string } | undefined;
      try {
        const p = await api<Profile>("/profile");
        if (p.latitude !== null && p.longitude !== null) {
          at = { lat: String(p.latitude), lng: String(p.longitude) };
          setLat(at.lat);
          setLng(at.lng);
        }
      } catch {
        // no saved location yet
      }
      await loadDeals(at);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function findMe() {
    setErr("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const at = { lat: p.coords.latitude.toFixed(5), lng: p.coords.longitude.toFixed(5) };
        setLat(at.lat);
        setLng(at.lng);
        loadDeals(at);
      },
      () => setErr("Could not get your location. Allow location access, or type it in under More filters.")
    );
  }

  function search(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    loadDeals();
  }

  async function toggleFavorite(storeId: number, isFav: boolean) {
    setErr("");
    try {
      await api(`/favorites/${storeId}`, { method: isFav ? "DELETE" : "POST" });
      await Promise.all([loadDeals(), loadFavs()]);
    } catch (e) {
      fail(e);
    }
  }

  async function reserve(deal: Deal) {
    setErr("");
    setMsg("");
    try {
      await api<Order>("/orders", {
        method: "POST",
        body: JSON.stringify({ deal_id: deal.deal_id, quantity: qty[deal.deal_id] ?? 1 }),
      });
      setMsg("Reserved. Show your pickup code at the store.");
      await Promise.all([loadDeals(), loadOrders()]);
      setTab("orders");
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

  if (!user) return <PageLoading />;

  const activeOrders = orders.filter((o) => o.status === "reserved").length;
  const tabs: Tab[] = [
    { id: "deals", label: "Deals", icon: Search },
    { id: "orders", label: "Orders", icon: ShoppingBag, badge: activeOrders || undefined },
    { id: "account", label: "Account", icon: UserIcon },
  ];

  return (
    <AppShell
      role="Shopper"
      email={user.email}
      tabs={tabs}
      active={tab}
      onTab={(t) => {
        setTab(t as TabId);
        setErr("");
        setMsg("");
      }}
    >
      {msg && <Alert kind="success">{msg}</Alert>}
      {err && <Alert kind="error">{err}</Alert>}

      {tab === "deals" && (
        <>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-white p-1">
            {[
              ["regular", "Regular deals", "Weeks of shelf life left"],
              ["eat_today", "Eat today", "Same-day food, deeper discounts"],
            ].map(([id, label, hint]) => (
              <button
                key={id}
                type="button"
                aria-pressed={lane === id}
                onClick={() => {
                  setLane(id);
                  loadDeals(undefined, id);
                }}
                className={`rounded-lg px-3 py-2 text-left ${
                  lane === id ? "bg-green-600 text-white" : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <span className="block text-sm font-semibold">{label}</span>
                <span className={`block text-xs ${lane === id ? "text-green-100" : "text-gray-500"}`}>
                  {hint}
                </span>
              </button>
            ))}
          </div>
          <form onSubmit={search} className="panel space-y-3 p-4">
            <div className="relative">
              <Search
                size={18}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search milk, bread or a store name"
                className="input pl-10"
                aria-label="Search deals"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} className="text-gray-400" />
                Searching within {radius} km
              </span>
              <button type="button" onClick={findMe} className="font-semibold text-green-700 underline">
                Use my location
              </button>
            </div>

            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-gray-700">More filters</summary>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="text-gray-700">
                  Category
                  <select value={category} onChange={(e) => setCategory(e.target.value)} className="input mt-1">
                    <option value="">All</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-gray-700">
                  Sort by
                  <select value={sort} onChange={(e) => setSort(e.target.value)} className="input mt-1">
                    <option value="distance">Nearest</option>
                    <option value="discount">Biggest discount</option>
                    <option value="expiry">Expiring soonest</option>
                    <option value="price">Lowest price</option>
                  </select>
                </label>
                <label className="text-gray-700">
                  Radius in km
                  <input value={radius} onChange={(e) => setRadius(e.target.value)} inputMode="decimal" className="input mt-1" />
                </label>
                                <label className="text-gray-700">
                  Shelf life left
                  <select value={minDays} onChange={(e) => setMinDays(e.target.value)} className="input mt-1">
                    <option value="0">Any</option>
                    <option value="7">7 days or more</option>
                    <option value="14">14 days or more</option>
                    <option value="30">30 days or more</option>
                    <option value="60">60 days or more</option>
                  </select>
                </label>
                <label className="text-gray-700">
                  Latitude
                  <input value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" className="input mt-1" />
                </label>
                <label className="text-gray-700">
                  Longitude
                  <input value={lng} onChange={(e) => setLng(e.target.value)} inputMode="decimal" className="input mt-1" />
                </label>
              </div>
            </details>

            <button disabled={searching} className="btn btn-primary w-full sm:w-auto">
              {searching ? "Searching" : "Search"}
            </button>
          </form>

          <div className="flex items-baseline justify-between">
            <h1 className="text-2xl font-bold">Deals near you</h1>
            <p className="text-sm text-gray-500">
              {deals.length} {deals.length === 1 ? "deal" : "deals"} found
            </p>
          </div>

          {deals.length === 0 && !searching && (
            <Empty
              title="No deals found nearby"
              hint="Try a bigger radius, clear the search, or check again later. Stores add new deals every day."
            />
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {deals.map((d) => {
              const count = qty[d.deal_id] ?? 1;
              const max = Math.min(10, d.quantity_available);
              return (
                <article key={d.deal_id} className={`panel border-l-4 ${freshEdge(d.days_left)} p-4 sm:p-5`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-lg font-semibold leading-snug">{d.product_name}</h3>
                      <p className="text-sm text-gray-500">
                        {d.unit}
                        {d.brand ? `, ${d.brand}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-2xl font-bold text-green-700">{rupees(d.deal_price)}</p>
                      <p className="text-sm text-gray-400 line-through">{rupees(d.mrp)}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="sticker">{d.discount_pct}% off</span>
                    <span
                      className={`text-sm font-semibold ${
                        d.days_left <= 1 ? "text-red-700" : d.days_left <= 3 ? "text-orange-700" : "text-gray-700"
                      }`}
                    >
                      {expiryText(d.days_left)}
                    </span>
                    {d.ends_at && <Countdown endsAt={d.ends_at} />}
                  </div>
                                    <p className="mt-2 text-sm text-gray-700">
                    <b>{d.date_type === "use_by" ? "Use by" : "Best before"}</b>{" "}
                    {new Date(`${d.expiry_date}T00:00:00`).toLocaleDateString("en-IN", {
                      day: "numeric", month: "short", year: "numeric",
                    })}
                    . Check the date before you pay.
                  </p>

                  <div className="mt-3 space-y-1 text-sm text-gray-600">
                    <p className="flex items-center gap-2 font-semibold text-ink">
                      {d.store_name}
                      {d.store_rating !== null && (
                        <span className="inline-flex items-center gap-0.5 text-sm font-normal text-gray-600">
                          <Star size={14} className="fill-amber-400 text-amber-500" />
                          {d.store_rating.toFixed(1)} ({d.store_rating_count})
                        </span>
                      )}
                      <button
                        onClick={() => toggleFavorite(d.store_id, d.is_favorite)}
                        aria-label={d.is_favorite ? "Remove store from favourites" : "Add store to favourites"}
                        className="ml-auto p-1.5"
                      >
                        <Heart size={18} className={d.is_favorite ? "fill-red-500 text-red-500" : "text-gray-400"} />
                      </button>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin size={16} className="mt-0.5 shrink-0 text-gray-400" />
                      <span>{d.distance_km} km away, {d.store_address}</span>
                    </p>
                    {d.pickup_hours && (
                      <p className="flex items-center gap-1.5">
                        <Clock size={16} className="shrink-0 text-gray-400" />
                        Pickup {d.pickup_hours}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                    <div className="flex items-center rounded-lg border border-gray-300">
                      <button
                        type="button"
                        aria-label="Fewer"
                        disabled={count <= 1}
                        onClick={() => setQty({ ...qty, [d.deal_id]: Math.max(1, count - 1) })}
                        className="flex h-11 w-11 items-center justify-center text-gray-700 disabled:opacity-30"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-7 text-center font-semibold">{count}</span>
                      <button
                        type="button"
                        aria-label="More"
                        disabled={count >= max}
                        onClick={() => setQty({ ...qty, [d.deal_id]: Math.min(max, count + 1) })}
                        className="flex h-11 w-11 items-center justify-center text-gray-700 disabled:opacity-30"
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                    <button onClick={() => reserve(d)} className="btn btn-primary flex-1">
                      Reserve for {rupees(Number(d.deal_price) * count)}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    {d.quantity_available} left. You pay at the store.
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}

      {tab === "orders" && (
        <>
          <h1 className="text-2xl font-bold">Your orders</h1>
          {orders.length === 0 && (
            <Empty title="No orders yet" hint="Reserve a deal and your pickup code will show up here.">
              <button onClick={() => setTab("deals")} className="btn btn-primary">Find deals</button>
            </Empty>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {orders.map((o) => (
              <article key={o.id} className="panel p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{o.quantity} x {o.product_name}</h3>
                    <p className="text-sm text-gray-600">{o.store_name}</p>
                    <p className="text-sm text-gray-500">{o.store_address}</p>
                  </div>
                  <Badge tone={statusTone(o.status)}>{statusLabel(o.status)}</Badge>
                </div>
                <p className="mt-2 text-sm text-gray-700">
                  Pay at the store: <b>{rupees(o.total)}</b>
                </p>

                {o.status === "reserved" && o.pickup_code && (
                  <div className="mt-3 rounded-lg bg-green-50 p-4 text-center">
                    <p className="text-sm font-semibold text-green-800">Show this code at the store</p>
                    <p className="mt-1 text-4xl font-bold tracking-[0.25em] text-green-800">{o.pickup_code}</p>
                    <p className="mt-1 text-xs text-gray-600">
                      Held for you until{" "}
                      {new Date(o.expires_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    <button onClick={() => cancel(o.id)} className="btn btn-danger btn-sm mt-3">
                      Cancel reservation
                    </button>
                  </div>
                )}

                {o.status === "completed" && (
                  <OrderFeedback orderId={o.id} reviewed={o.reviewed} reported={o.reported} onDone={loadOrders} />
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {tab === "account" && (
        <>
          <h1 className="text-2xl font-bold">Your account</h1>
          <ProfileCard
            onLocation={(a, b) => {
              setLat(a);
              setLng(b);
              loadDeals({ lat: a, lng: b });
            }}
          />
          <Impact role="customer" refreshKey={orders.filter((o) => o.status === "completed").length} />
          <Section title="Favourite stores" hint="You get a notification when these stores post a new deal.">
            {favs.length === 0 && (
              <p className="text-sm text-gray-500">Tap the heart on a deal to follow its store.</p>
            )}
            {favs.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
                <div className="min-w-0">
                  <p className="font-semibold">{f.name}</p>
                  <p className="truncate text-sm text-gray-500">{f.address}</p>
                </div>
                <button onClick={() => toggleFavorite(f.id, true)} className="btn btn-outline btn-sm">
                  Remove
                </button>
              </div>
            ))}
          </Section>
        </>
      )}
    </AppShell>
  );
}