"use client";

import { useEffect, useState } from "react";

function secondsLeft(endsAt: string) {
  return Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000));
}

export default function Countdown({ endsAt }: { endsAt: string }) {
  const [secs, setSecs] = useState(() => secondsLeft(endsAt));

  useEffect(() => {
    const timer = setInterval(() => setSecs(secondsLeft(endsAt)), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  if (secs <= 0) {
    return <p className="text-sm font-semibold text-gray-500">Deal ended</p>;
  }
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return (
    <p className="text-sm font-semibold text-red-600">
      ⏱ Ends in {h}h {m}m {s}s
    </p>
  );
}