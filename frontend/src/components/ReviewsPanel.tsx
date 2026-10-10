"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Reviews = {
  average: number | null;
  count: number;
  reviews: {
    id: number;
    rating: number;
    comment: string | null;
    product_name: string;
    created_at: string;
  }[];
};

type ReportItem = {
  id: number;
  product_name: string;
  reason: string;
  details: string | null;
  status: string;
  admin_note: string | null;
  created_at: string;
};

const REASON_LABEL: Record<string, string> = {
  expired_or_spoiled: "Expired or spoiled",
  wrong_product: "Wrong product",
  wrong_quantity: "Wrong quantity",
  other: "Something else",
};

export default function ReviewsPanel({ storeId }: { storeId: number }) {
  const [reviews, setReviews] = useState<Reviews | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);

  useEffect(() => {
    api<Reviews>(`/reviews/store?store_id=${storeId}`).then(setReviews).catch(() => {});
    api<ReportItem[]>(`/reports/store?store_id=${storeId}`).then(setReports).catch(() => {});
  }, [storeId]);

  if (!reviews) return null;

  return (
    <section className="bg-white rounded-xl shadow p-4">
      <h2 className="font-semibold mb-2">Customer feedback</h2>
      {reviews.count === 0 ? (
        <p className="text-sm text-gray-500">No ratings yet. They appear after customers collect their orders.</p>
      ) : (
        <p className="mb-2">
          <span className="text-2xl font-bold text-yellow-500">★ {reviews.average}</span>{" "}
          <span className="text-sm text-gray-600">from {reviews.count} rating(s)</span>
        </p>
      )}
      {reviews.reviews.slice(0, 5).map((r) => (
        <div key={r.id} className="border-t py-2 text-sm">
          <p>
            <span className="text-yellow-500">{"★".repeat(r.rating)}</span>
            <span className="text-gray-300">{"★".repeat(5 - r.rating)}</span>{" "}
            <span className="text-gray-600">{r.product_name}</span>
          </p>
          {r.comment && <p className="text-gray-800">{r.comment}</p>}
        </div>
      ))}

      {reports.length > 0 && (
        <div className="mt-4">
          <h3 className="font-medium text-sm mb-1">Problem reports about your store</h3>
          {reports.map((r) => (
            <div key={r.id} className="border-t py-2 text-sm">
              <p>
                <b>{REASON_LABEL[r.reason] ?? r.reason}</b> · {r.product_name}{" "}
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs">{r.status}</span>
              </p>
              {r.details && <p className="text-gray-700">{r.details}</p>}
              {r.admin_note && <p className="text-gray-500">Admin note: {r.admin_note}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}