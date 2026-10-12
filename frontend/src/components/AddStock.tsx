"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import BarcodeScanner from "@/components/BarcodeScanner";

type Category = { id: number; name: string; marketplace_allowed?: boolean };
type Product = { id: number; name: string; unit: string; mrp: string };
type Lookup = {
  source: string;
  barcode: string;
  product_id: number | null;
  name: string | null;
  brand: string | null;
  unit: string | null;
};

export default function AddStock({
  storeId,
  refreshKey,
  onDone,
}: {
  storeId: number;
  refreshKey: number;
  onDone: () => void;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [scanning, setScanning] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [p, setP] = useState({
    name: "", brand: "", barcode: "", unit: "", mrp: "", category_id: "", date_type: "best_before",
  });
  const [b, setB] = useState({
    product_id: "", batch_no: "", quantity: "", expiry_date: "", cost_price: "",
  });

  const fail = (e: unknown) =>
    setErr(e instanceof Error ? e.message : "Something went wrong");

  async function loadLists() {
    try {
      const [c, pr] = await Promise.all([
        api<Category[]>("/categories"),
        api<Product[]>(`/products?store_id=${storeId}`),
      ]);
      setCategories(c);
      setProducts(pr);
      setP((prev) =>
        prev.category_id || c.length === 0
          ? prev
          : { ...prev, category_id: String(c[0].id) }
      );
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    loadLists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, refreshKey]);

  async function onScanned(code: string) {
    setScanning(false);
    setErr("");
    setMsg("");
    try {
      const r = await api<Lookup>(`/barcode/${code}?store_id=${storeId}`);
      if (r.source === "store" && r.product_id) {
        setB((prev) => ({ ...prev, product_id: String(r.product_id) }));
        setMsg(`Found in your catalogue: ${r.name}. Enter the stock details on the right.`);
      } else if (r.source === "openfoodfacts") {
        setP((prev) => ({
          ...prev,
          barcode: code,
          name: r.name ?? "",
          brand: r.brand ?? "",
          unit: r.unit ?? "",
        }));
        setMsg("Found details online. Please check them, add the MRP, then click Add product.");
      } else {
        setP((prev) => ({ ...prev, barcode: code }));
        setMsg("New barcode. Fill in the product details on the left.");
      }
    } catch (e) {
      setP((prev) => ({ ...prev, barcode: code }));
      fail(e);
    }
  }

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const created = await api<Product>("/products", {
        method: "POST",
        body: JSON.stringify({
          store_id: storeId,
          category_id: Number(p.category_id),
          name: p.name,
          brand: p.brand || null,
          barcode: p.barcode || null,
          unit: p.unit,
          mrp: Number(p.mrp),
          date_type: p.date_type,
        }),
      });
      setMsg("Product added. Now add its stock on the right.");
      setP({ ...p, name: "", brand: "", barcode: "", unit: "", mrp: "" });
      setB((prev) => ({ ...prev, product_id: String(created.id) }));
      await loadLists();
    } catch (e2) {
      fail(e2);
    }
  }

  async function addBatch(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      await api("/batches", {
        method: "POST",
        body: JSON.stringify({
          product_id: Number(b.product_id),
          batch_no: b.batch_no || null,
          quantity: Number(b.quantity),
          expiry_date: b.expiry_date,
          cost_price: b.cost_price ? Number(b.cost_price) : null,
        }),
      });
      setMsg("Stock added.");
      setB({ ...b, batch_no: "", quantity: "", expiry_date: "", cost_price: "" });
      onDone();
    } catch (e2) {
      fail(e2);
    }
  }

  return (
    <section className="panel p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-semibold">Add products and stock</h2>
        <button onClick={() => setScanning(!scanning)}
          className="border border-green-600 text-green-700 rounded px-3 py-1 text-sm">
          {scanning ? "Close scanner" : "Scan barcode"}
        </button>
      </div>

      {scanning && <BarcodeScanner onScan={onScanned} onClose={() => setScanning(false)} />}
      {msg && <p className="bg-green-100 text-green-800 rounded-lg p-2 mb-3 text-sm">{msg}</p>}
      {err && <p className="bg-red-100 text-red-700 rounded-lg p-2 mb-3 text-sm">{err}</p>}

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={addProduct} className="space-y-2">
          <p className="text-sm font-medium">1. New product</p>
          <input required placeholder="Name (e.g. Amul Milk)" value={p.name}
            onChange={(e) => setP({ ...p, name: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <input placeholder="Brand (optional)" value={p.brand}
            onChange={(e) => setP({ ...p, brand: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <input placeholder="Barcode (optional)" value={p.barcode}
            onChange={(e) => setP({ ...p, barcode: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <div className="flex gap-2">
            <input required placeholder="Unit (500 ml)" value={p.unit}
              onChange={(e) => setP({ ...p, unit: e.target.value })}
              className="w-1/2 border rounded px-3 py-2" />
            <input required type="number" min="1" step="0.01" placeholder="MRP in ₹" value={p.mrp}
              onChange={(e) => setP({ ...p, mrp: e.target.value })}
              className="w-1/2 border rounded px-3 py-2" />
          </div>
          <select required value={p.category_id}
            onChange={(e) => setP({ ...p, category_id: e.target.value })}
            className="w-full border rounded px-3 py-2">
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.marketplace_allowed === false ? " (store only)" : ""}
              </option>
            ))}
          </select>
              <label className="block text-sm text-gray-600">
            Date on the pack
            <select value={p.date_type}
              onChange={(e) => setP({ ...p, date_type: e.target.value })}
              className="w-full border rounded px-3 py-2 text-gray-900">
              <option value="best_before">Best before (quality)</option>
              <option value="use_by">Use by (safety)</option>
          </select>
          </label>
          <button className="w-full bg-green-600 text-white rounded-lg py-2 font-semibold">
            Add product
          </button>
        </form>

        <form onSubmit={addBatch} className="space-y-2">
          <p className="text-sm font-medium">2. Add stock (a batch)</p>
          <select required value={b.product_id}
            onChange={(e) => setB({ ...b, product_id: e.target.value })}
            className="w-full border rounded px-3 py-2">
            <option value="">Choose a product</option>
            {products.map((pr) => (
              <option key={pr.id} value={pr.id}>{pr.name} ({pr.unit})</option>
            ))}
          </select>
          <input placeholder="Batch number (optional)" value={b.batch_no}
            onChange={(e) => setB({ ...b, batch_no: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <input required type="number" min="1" placeholder="Quantity" value={b.quantity}
            onChange={(e) => setB({ ...b, quantity: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <label className="block text-sm text-gray-600">
            Expiry date
            <input required type="date" value={b.expiry_date}
              onChange={(e) => setB({ ...b, expiry_date: e.target.value })}
              className="w-full border rounded px-3 py-2 text-gray-900" />
          </label>
          <input type="number" min="0" step="0.01" placeholder="Your cost price in ₹ (optional)"
            value={b.cost_price}
            onChange={(e) => setB({ ...b, cost_price: e.target.value })}
            className="w-full border rounded px-3 py-2" />
          <button className="w-full bg-green-600 text-white rounded-lg py-2 font-semibold">
            Add stock
          </button>
        </form>
      </div>
    </section>
  );
}