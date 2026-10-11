"use client";

import {
  ClipboardList, House, MapPin, Package, Store as StoreIcon, Tag,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRequireRole } from "@/lib/auth";
import AddStock from "@/components/AddStock";
import AppShell, { type Tab } from "@/components/AppShell";
import CsvImport from "@/components/CsvImport";
import DealsPanel from "@/components/DealsPanel";
import Impact from "@/components/Impact";
import ManageStock from "@/components/ManageStock";
import ReviewsPanel from "@/components/ReviewsPanel";
import StoreSettings from "@/components/StoreSettings";
import {
  Alert, Badge, Empty, PageLoading, Section, rupees, statusLabel, statusTone,
} from "@/components/ui";

type Store = {
  id: number;
  name: string;
  address: string;
  pincode: string;
  status: string;
  is_paused: boolean;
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

type TabId = "home" | "stock" | "deals" | "orders" | "store";

const TILES = [
  { key: "URGENT", label: "Urgent", edge: "border-t-red-600", text: "text-red-700" },
  { key: "DISCOUNT", label: "Discount now", edge: "border-t-orange-500", text: "text-orange-700" },
  { key: "WATCH", label: "Watch", edge: "border-t-yellow-500", text: "text-yellow-700" },
  { key: "NORMAL", label: "Fine", edge: "border-t-green-600", text: "text-green-700" },
  { key: "EXPIRED", label: "Expired", edge: "border-t-gray-400", text: "text-gray-600" },
];

export default function MerchantPage() {
  const user = useRequireRole("merchant");
  const [tab, setTab] = useState<TabId>("home");
  const [loaded, setLoaded] = useState(false);
  const [store, setStore] = useState<Store | null>(null);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [tick, setTick] = useState(0);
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

  const changed = () => {
    setTick((t) => t + 1);
    loadAll();
  };

  useEffect(() => {
    if (user) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function locate() {
    setErr("");
    navigator.geolocation.getCurrentPosition(
      (p) =>
        setForm((f) => ({
          ...f,
          latitude: p.coords.latitude.toFixed(5),
          longitude: p.coords.longitude.toFixed(5),
        })),
      () => setErr("Could not get your location. Allow location access, or type it in.")
    );
  }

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
      setMsg(`Order #${o.id} completed. Hand over ${o.quantity} x ${o.product_name} and collect ${rupees(o.total)}.`);
      setCode("");
      await loadAll();
    } catch (e2) {
      fail(e2);
    }
  }

  if (!user || !loaded) return <PageLoading />;

  const waiting = orders.filter((o) => o.status === "reserved").length;
  const tabs: Tab[] = store
    ? [
        { id: "home", label: "Home", icon: House },
        { id: "stock", label: "Stock", icon: Package },
        { id: "deals", label: "Deals", icon: Tag },
        { id: "orders", label: "Orders", icon: ClipboardList, badge: waiting || undefined },
        { id: "store", label: "Store", icon: StoreIcon },
      ]
    : [];

  return (
    <AppShell
      role="Store owner"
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

      {!store && (
        <Section title="Set up your store" hint="Customers nearby will find your deals once an admin approves your store.">
          <form onSubmit={createStore} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-gray-700">
              Store name
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input mt-1 font-normal" />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              PIN code
              <input required inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} className="input mt-1 font-normal" />
            </label>
            <label className="text-sm font-semibold text-gray-700 sm:col-span-2">
              Address
              <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input mt-1 font-normal" />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Latitude
              <input value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} inputMode="decimal" className="input mt-1 font-normal" />
            </label>
            <label className="text-sm font-semibold text-gray-700">
              Longitude
              <input value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} inputMode="decimal" className="input mt-1 font-normal" />
            </label>
            <button type="button" onClick={locate} className="btn btn-outline sm:col-span-2">
              <MapPin size={16} /> Use my current location (do this inside your store)
            </button>
            <button className="btn btn-primary sm:col-span-2">Create store</button>
          </form>
        </Section>
      )}

      {store && tab === "home" && (
        <>
          <div className="panel p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl font-bold">{store.name}</h1>
                <p className="text-sm text-gray-600">{store.address}</p>
                <p className="text-sm text-gray-500">PIN {store.pincode}</p>
              </div>
              <Badge tone={statusTone(store.status)}>{statusLabel(store.status)}</Badge>
            </div>
          </div>

          {store.status !== "approved" && (
            <Alert kind="warn">
              Your store is <b>{store.status}</b>. Customers see your deals only after it is approved.
            </Alert>
          )}
          {store.is_paused && (
            <Alert kind="warn">
              Your store is paused, so customers cannot see your deals. You can reopen it in the Store tab.
            </Alert>
          )}

          <Section title="Verify pickup" hint="Ask the customer for their 6-digit code, then enter it here.">
            <form onSubmit={verify} className="flex flex-col gap-3 sm:flex-row">
              <input
                required
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="off"
                placeholder="000000"
                aria-label="6-digit pickup code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                className="input text-center text-2xl font-bold tracking-[0.35em] sm:max-w-xs"
              />
              <button className="btn btn-primary">Complete order</button>
            </form>
          </Section>

          {dash && (
            <>
              <div>
                <h2 className="mb-2 text-lg font-semibold">Your stock today</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {TILES.map((t, i) => (
                    <div
                      key={t.key}
                      className={`panel border-t-4 ${t.edge} p-4 ${i === 4 ? "col-span-2 sm:col-span-1" : ""}`}
                    >
                      <p className={`text-3xl font-bold ${t.text}`}>{dash.counts[t.key] ?? 0}</p>
                      <p className="text-sm text-gray-600">{t.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="panel p-4">
                  <p className="text-sm text-gray-600">Value of stock that needs a discount</p>
                  <p className="text-2xl font-bold text-orange-700">{rupees(dash.value_at_risk_rs)}</p>
                </div>
                <div className="panel p-4">
                  <p className="text-sm text-gray-600">Value of expired stock</p>
                  <p className="text-2xl font-bold text-gray-700">{rupees(dash.expired_value_rs)}</p>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button onClick={() => setTab("stock")} className="btn btn-outline">Add stock</button>
                <button onClick={() => setTab("deals")} className="btn btn-outline">Make a deal</button>
              </div>
            </>
          )}

          <Impact role="merchant" storeId={store.id} refreshKey={orders.filter((o) => o.status === "completed").length} />
        </>
      )}

      {store && tab === "stock" && (
        <>
          <h1 className="text-2xl font-bold">Stock</h1>
          <AddStock storeId={store.id} refreshKey={tick} onDone={changed} />
          <CsvImport storeId={store.id} onDone={changed} />

          <Section title="Stock and expiry">
            {batches.length === 0 && (
              <Empty title="No stock yet" hint="Add a product and its first batch above, or import a file." />
            )}
            {batches.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line py-3 first:border-t-0"
              >
                <div className="min-w-0">
                  <p className="font-semibold">{b.product_name}</p>
                  <p className="text-sm text-gray-500">
                    {b.category}
                    {b.batch_no ? `, batch ${b.batch_no}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-700">
                  <span>{b.quantity_available} units</span>
                  <span>Expires {b.expiry_date}</span>
                  <Badge tone={statusTone(b.status)}>
                    {b.status === "EXPIRED" ? statusLabel(b.status) : `${statusLabel(b.status)}, ${b.days_left} days`}
                  </Badge>
                </div>
              </div>
            ))}
          </Section>

          <ManageStock storeId={store.id} refreshKey={tick} onChanged={changed} />
        </>
      )}

      {store && tab === "deals" && (
        <>
          <h1 className="text-2xl font-bold">Deals</h1>
          <DealsPanel storeId={store.id} refreshKey={tick} onChanged={loadAll} />
        </>
      )}

      {store && tab === "orders" && (
        <>
          <h1 className="text-2xl font-bold">Orders</h1>
          {orders.length === 0 && (
            <Empty title="No orders yet" hint="Reservations from customers show up here. Publish a deal to get the first one." />
          )}
          {orders.length > 0 && (
            <div className="panel divide-y divide-line">
              {orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="font-semibold">{o.quantity} x {o.product_name}</p>
                    <p className="text-sm text-gray-500">Order #{o.id}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-semibold">{rupees(o.total)}</span>
                    <Badge tone={statusTone(o.status)}>{statusLabel(o.status)}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {store && tab === "store" && (
        <>
          <h1 className="text-2xl font-bold">Store</h1>
          <StoreSettings storeId={store.id} onChanged={loadAll} />
          <ReviewsPanel storeId={store.id} />
        </>
      )}
    </AppShell>
  );
}