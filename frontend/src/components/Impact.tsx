"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type ImpactData = {
  orders_completed: number;
  units_rescued: number;
  revenue_rs: number;
  customer_savings_rs: number;
};

export default function Impact({
  role,
  storeId,
  refreshKey = 0,
}: {
  role: "merchant" | "customer";
  storeId?: number;
  refreshKey?: number;
}) {
  const [data, setData] = useState<ImpactData | null>(null);

  useEffect(() => {
    const path =
      role === "merchant" ? `/impact/merchant?store_id=${storeId}` : "/impact/customer";
    api<ImpactData>(path).then(setData).catch(() => setData(null));
  }, [role, storeId, refreshKey]);

  if (!data) return null;

  const cards =
    role === "merchant"
      ? [
          ["Pickups completed", String(data.orders_completed)],
          ["Units rescued from waste", String(data.units_rescued)],
          ["Money recovered", `₹${data.revenue_rs.toFixed(2)}`],
          ["Customers saved", `₹${data.customer_savings_rs.toFixed(2)}`],
        ]
      : [
          ["Pickups completed", String(data.orders_completed)],
          ["Units rescued from waste", String(data.units_rescued)],
          ["You paid", `₹${data.revenue_rs.toFixed(2)}`],
          ["You saved", `₹${data.customer_savings_rs.toFixed(2)}`],
        ];

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <h2 className="font-semibold mb-3">Your impact</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {cards.map(([label, value]) => (
          <div key={label} className="bg-green-50 rounded-lg p-3">
            <p className="text-xl font-bold text-green-700">{value}</p>
            <p className="text-xs text-gray-600">{label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}