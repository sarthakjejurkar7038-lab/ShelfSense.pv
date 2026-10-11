"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Batch = {
  id: number;
  product_id: number;
  product_name: string;
  category: string;
  batch_no: string | null;
  quantity_available: number;
  expiry_date: string;
  days_left: number;
  status: string;
};

type Product = {
  id: number;
  category_id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  unit: string;
  mrp: string;
};

type Category = { id: number; name: string };

type WriteOffs = {
  total_rs: string;
  items: { id: number; product_name: string; quantity: number; value_rs: string }[];
};

export default function ManageStock({
  storeId,
  refreshKey,
  onChanged,
}: {
  storeId: number;
  refreshKey: number;
  onChanged: () => void;
}) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [writeOffs, setWriteOffs] = useState<WriteOffs | null>(null);
  const [editBatch, setEditBatch] = useState<number | null>(null);
  const [bForm, setBForm] = useState({ batch_no: "", quantity: "", expiry_date: "", cost_price: "" });
  const [editProduct, setEditProduct] = useState<number | null>(null);
  const [pForm, setPForm] = useState({
    name: "", brand: "", barcode: "", unit: "", mrp: "", category_id: "",
  });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const fail = (e: unknown) => setErr(e instanceof Error ? e.message : "Something went wrong");

  async function load() {
    try {
      const [b, p, c, w] = await Promise.all([
        api<Batch[]>(`/batches?store_id=${storeId}`),
        api<Product[]>(`/products?store_id=${storeId}`),
        api<Category[]>("/categories"),
        api<WriteOffs>(`/write-offs?store_id=${storeId}`),
      ]);
      setBatches(b);
      setProducts(p);
      setCategories(c);
      setWriteOffs(w);
    } catch (e) {
      fail(e);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, refreshKey]);

  function startBatch(b: Batch) {
    setErr("");
    setMsg("");
    setEditBatch(b.id);
    setBForm({
      batch_no: b.batch_no ?? "",
      quantity: String(b.quantity_available),
      expiry_date: b.expiry_date,
      cost_price: "",
    });
  }

  async function saveBatch(e: React.FormEvent) {
    e.preventDefault();
    if (editBatch === null) return;
    setErr("");
    setMsg("");
    try {
      await api(`/batches/${editBatch}`, {
        method: "PATCH",
        body: JSON.stringify({
          batch_no: bForm.batch_no || null,
          quantity: Number(bForm.quantity),
          expiry_date: bForm.expiry_date,
          ...(bForm.cost_price ? { cost_price: Number(bForm.cost_price) } : {}),
        }),
      });
      setMsg("Batch updated.");
      setEditBatch(null);
      onChanged();
    } catch (e2) {
      fail(e2);
    }
  }

  async function writeOff(b: Batch) {
    if (!window.confirm(`Write off ${b.quantity_available} expired units of ${b.product_name}?`)) return;
    setErr("");
    setMsg("");
    try {
      const r = await api<{ quantity: number; value_rs: string }>(
        `/batches/${b.id}/write-off`,
        { method: "POST" }
      );
      setMsg(`Written off ${r.quantity} units (₹${Number(r.value_rs).toFixed(2)}).`);
      onChanged();
    } catch (e) {
      fail(e);
    }
  }

  function startProduct(p: Product) {
    setErr("");
    setMsg("");
    setEditProduct(p.id);
    setPForm({
      name: p.name,
      brand: p.brand ?? "",
      barcode: p.barcode ?? "",
      unit: p.unit,
      mrp: String(Number(p.mrp)),
      category_id: String(p.category_id),
    });
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (editProduct === null) return;
    setErr("");
    setMsg("");
    try {
      await api(`/products/${editProduct}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: pForm.name,
          brand: pForm.brand || null,
          barcode: pForm.barcode || null,
          unit: pForm.unit,
          mrp: Number(pForm.mrp),
          category_id: Number(pForm.category_id),
        }),
      });
      setMsg("Product updated.");
      setEditProduct(null);
      onChanged();
    } catch (e2) {
      fail(e2);
    }
  }

  async function deleteProduct(p: Product) {
    if (!window.confirm(`Delete ${p.name}? This cannot be undone.`)) return;
    setErr("");
    setMsg("");
    try {
      await api(`/products/${p.id}`, { method: "DELETE" });
      setMsg("Product deleted.");
      onChanged();
    } catch (e) {
      fail(e);
    }
  }

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <details>
        <summary className="font-semibold cursor-pointer">
          Manage stock (edit, delete, write off)
        </summary>
        {msg && <p className="mt-3 text-sm bg-green-100 text-green-800 rounded p-2">{msg}</p>}
        {err && <p className="mt-3 text-sm bg-red-100 text-red-700 rounded p-2">{err}</p>}

        <h3 className="mt-4 font-medium text-sm">Stock batches</h3>
        {batches.length === 0 && <p className="text-sm text-gray-500">No stock yet.</p>}
        {batches.map((b) => (
          <div key={b.id} className="border-t py-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <b>{b.product_name}</b> · {b.quantity_available} units · expires {b.expiry_date} ·{" "}
                {b.status}
              </span>
              <span className="flex gap-3">
                <button onClick={() => startBatch(b)} className="text-green-700 underline">
                  Edit
                </button>
                {b.status === "EXPIRED" && b.quantity_available > 0 && (
                  <button onClick={() => writeOff(b)} className="text-red-600 underline">
                    Write off
                  </button>
                )}
              </span>
            </div>
            {editBatch === b.id && (
              <form onSubmit={saveBatch} className="mt-2 grid gap-2 sm:grid-cols-2 border rounded-lg p-3">
                <input placeholder="Batch number" value={bForm.batch_no}
                  onChange={(e) => setBForm({ ...bForm, batch_no: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input required type="number" min="1" placeholder="Quantity" value={bForm.quantity}
                  onChange={(e) => setBForm({ ...bForm, quantity: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input required type="date" value={bForm.expiry_date}
                  onChange={(e) => setBForm({ ...bForm, expiry_date: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input type="number" min="0" step="0.01"
                  placeholder="Cost price in ₹ (empty = keep as is)" value={bForm.cost_price}
                  onChange={(e) => setBForm({ ...bForm, cost_price: e.target.value })}
                  className="border rounded px-3 py-2" />
                <div className="flex gap-2 sm:col-span-2">
                  <button className="bg-green-600 text-white rounded px-4 py-1">Save</button>
                  <button type="button" onClick={() => setEditBatch(null)}
                    className="border rounded px-4 py-1">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        ))}

        <h3 className="mt-5 font-medium text-sm">Products</h3>
        {products.length === 0 && <p className="text-sm text-gray-500">No products yet.</p>}
        {products.map((p) => (
          <div key={p.id} className="border-t py-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <b>{p.name}</b> ({p.unit}) · MRP ₹{Number(p.mrp).toFixed(2)}
              </span>
              <span className="flex gap-3">
                <button onClick={() => startProduct(p)} className="text-green-700 underline">
                  Edit
                </button>
                <button onClick={() => deleteProduct(p)} className="text-red-600 underline">
                  Delete
                </button>
              </span>
            </div>
            {editProduct === p.id && (
              <form onSubmit={saveProduct} className="mt-2 grid gap-2 sm:grid-cols-2 border rounded-lg p-3">
                <input required placeholder="Name" value={pForm.name}
                  onChange={(e) => setPForm({ ...pForm, name: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input placeholder="Brand" value={pForm.brand}
                  onChange={(e) => setPForm({ ...pForm, brand: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input placeholder="Barcode" value={pForm.barcode}
                  onChange={(e) => setPForm({ ...pForm, barcode: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input required placeholder="Unit" value={pForm.unit}
                  onChange={(e) => setPForm({ ...pForm, unit: e.target.value })}
                  className="border rounded px-3 py-2" />
                <input required type="number" min="1" step="0.01" placeholder="MRP in ₹"
                  value={pForm.mrp}
                  onChange={(e) => setPForm({ ...pForm, mrp: e.target.value })}
                  className="border rounded px-3 py-2" />
                <select value={pForm.category_id}
                  onChange={(e) => setPForm({ ...pForm, category_id: e.target.value })}
                  className="border rounded px-3 py-2">
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <div className="flex gap-2 sm:col-span-2">
                  <button className="bg-green-600 text-white rounded px-4 py-1">Save</button>
                  <button type="button" onClick={() => setEditProduct(null)}
                    className="border rounded px-4 py-1">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        ))}

        {writeOffs && (
          <div className="mt-5 text-sm">
            <h3 className="font-medium">Written-off stock</h3>
            <p className="text-gray-700">
              Total loss recorded: <b>₹{Number(writeOffs.total_rs).toFixed(2)}</b>
            </p>
            {writeOffs.items.map((w) => (
              <p key={w.id} className="text-gray-600">
                {w.quantity} × {w.product_name}: ₹{Number(w.value_rs).toFixed(2)}
              </p>
            ))}
          </div>
        )}
      </details>
    </section>
  );
}