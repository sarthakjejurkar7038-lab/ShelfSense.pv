"use client";

import { useState } from "react";
import { api } from "@/lib/api";

const REASONS: [string, string][] = [
  ["expired_or_spoiled", "Expired or spoiled"],
  ["wrong_product", "Wrong product"],
  ["wrong_quantity", "Wrong quantity"],
  ["other", "Something else"],
];

export default function OrderFeedback({
  orderId,
  reviewed,
  reported,
  onDone,
}: {
  orderId: number;
  reviewed: boolean;
  reported: boolean;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<"rate" | "report" | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reason, setReason] = useState("expired_or_spoiled");
  const [details, setDetails] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(path: string, body: object, done: string) {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      await api(path, { method: "POST", body: JSON.stringify(body) });
      setMsg(done);
      setMode(null);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 text-sm">
      {msg && <p className="text-green-700 mb-1">{msg}</p>}
      {err && <p className="text-red-600 mb-1">{err}</p>}

      <div className="flex flex-wrap gap-3">
        {reviewed ? (
          <span className="text-gray-500">★ You rated this order</span>
        ) : (
          <button onClick={() => setMode(mode === "rate" ? null : "rate")}
            className="text-green-700 underline">
            Rate this store
          </button>
        )}
        {reported ? (
          <span className="text-gray-500">You reported a problem</span>
        ) : (
          <button onClick={() => setMode(mode === "report" ? null : "report")}
            className="text-red-600 underline">
            Report a problem
          </button>
        )}
      </div>

      {mode === "rate" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send("/reviews", { order_id: orderId, rating, comment: comment || null },
              "Thanks for your rating!");
          }}
          className="mt-2 border rounded-lg p-3 space-y-2"
        >
          <div className="flex gap-1 text-2xl">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} onClick={() => setRating(n)}
                className={n <= rating ? "text-yellow-500" : "text-gray-300"}
                aria-label={`${n} stars`}>
                ★
              </button>
            ))}
          </div>
          <textarea maxLength={500} placeholder="Comment (optional)" value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="w-full border rounded px-2 py-1" rows={2} />
          <button disabled={busy}
            className="bg-green-600 text-white rounded px-4 py-1 disabled:opacity-50">
            Submit rating
          </button>
        </form>
      )}

      {mode === "report" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send("/reports", { order_id: orderId, reason, details: details || null },
              "Report sent. Our team will review it.");
          }}
          className="mt-2 border rounded-lg p-3 space-y-2"
        >
          <select value={reason} onChange={(e) => setReason(e.target.value)}
            className="w-full border rounded px-2 py-1">
            {REASONS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <textarea maxLength={500} placeholder="What went wrong? (optional)" value={details}
            onChange={(e) => setDetails(e.target.value)}
            className="w-full border rounded px-2 py-1" rows={2} />
          <button disabled={busy}
            className="bg-red-600 text-white rounded px-4 py-1 disabled:opacity-50">
            Send report
          </button>
        </form>
      )}
    </div>
  );
}