"use client";

import { Bell } from "lucide-react";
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
      // the bell is optional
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
    <div className="relative">
      <button
        onClick={toggle}
        aria-label="Notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-white shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <p className="border-b border-line px-4 py-3 font-semibold">Notifications</p>
            {notes.length === 0 && (
              <p className="p-4 text-sm text-gray-500">Nothing new yet.</p>
            )}
            {notes.map((n) => (
              <div
                key={n.id}
                className={`border-b border-line px-4 py-3 text-sm last:border-b-0 ${
                  fresh.includes(n.id) ? "bg-green-50" : ""
                }`}
              >
                <p className="font-semibold">{n.title}</p>
                <p className="text-gray-600">{n.body}</p>
                <p className="mt-1 text-xs text-gray-400">
                  {new Date(n.created_at).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}