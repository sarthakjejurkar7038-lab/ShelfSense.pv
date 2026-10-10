"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Note = {
  id: number;
  type: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [fresh, setFresh] = useState<number[]>([]);
  const unread = notes.filter((n) => !n.is_read).length;

  async function load() {
    try {
      setNotes(await api<Note[]>("/notifications"));
    } catch {
      // ignore: the bell is optional
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, []);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && unread > 0) {
      setFresh(notes.filter((n) => !n.is_read).map((n) => n.id));
      try {
        await api("/notifications/read-all", { method: "POST" });
        setNotes((prev) => prev.map((n) => ({ ...n, is_read: true })));
      } catch {
        // ignore
      }
    }
  }

  return (
    <span className="relative inline-block mr-3 align-middle">
      <button onClick={toggle} className="relative text-lg" aria-label="Notifications">
        🔔
        {unread > 0 && (
          <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs rounded-full px-1.5">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-white text-gray-900 border rounded-xl shadow-lg z-50 text-left">
          {notes.length === 0 && <p className="p-4 text-sm text-gray-500">No notifications yet.</p>}
          {notes.map((n) => (
            <div key={n.id}
              className={`p-3 border-b text-sm ${fresh.includes(n.id) ? "bg-green-50" : ""}`}>
              <p className="font-semibold">{n.title}</p>
              <p className="text-gray-600">{n.body}</p>
              <p className="text-xs text-gray-400 mt-1">
                {new Date(n.created_at).toLocaleString("en-IN")}
              </p>
            </div>
          ))}
        </div>
      )}
    </span>
  );
}