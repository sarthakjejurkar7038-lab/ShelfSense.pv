"use client";

import { PilotBanner, SiteFooter } from "@/components/PilotBanner";
import type { LucideIcon } from "lucide-react";
import { LogOut } from "lucide-react";
import type { ReactNode } from "react";
import NotificationBell from "@/components/NotificationBell";
import { Wordmark } from "@/components/ui";
import { logout } from "@/lib/api";

export type Tab = { id: string; label: string; icon: LucideIcon; badge?: number };

export default function AppShell({
  role,
  email,
  tabs,
  active,
  onTab,
  children,
}: {
  role: string;
  email: string;
  tabs: Tab[];
  active: string;
  onTab: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen">
            <PilotBanner />
      <header className="sticky top-0 z-40 border-b border-line bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4">
          <Wordmark />
          <span className="hidden rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700 sm:inline">
            {role}
          </span>

          {tabs.length > 0 && (
            <nav className="ml-4 hidden h-full items-stretch gap-1 md:flex" aria-label="Main">
              {tabs.map((t) => {
                const on = active === t.id;
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => onTab(t.id)}
                    aria-current={on ? "page" : undefined}
                    className={`flex items-center gap-2 border-b-2 px-3 text-sm font-semibold ${
                      on
                        ? "border-green-600 text-green-700"
                        : "border-transparent text-gray-600 hover:text-ink"
                    }`}
                  >
                    <Icon size={18} />
                    {t.label}
                    {!!t.badge && (
                      <span className="rounded-full bg-red-600 px-1.5 text-xs text-white">
                        {t.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-1">
            <NotificationBell />
            <span className="hidden max-w-40 truncate text-sm text-gray-500 lg:block">
              {email}
            </span>
            <button onClick={logout} className="btn btn-ghost btn-sm" aria-label="Log out">
              <LogOut size={16} />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-5 pb-28 md:pb-10">
        {children}
                <SiteFooter />
      </main>

      {tabs.length > 0 && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
          aria-label="Main"
        >
          <ul
            className="grid"
            style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
          >
            {tabs.map((t) => {
              const on = active === t.id;
              const Icon = t.icon;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => onTab(t.id)}
                    aria-current={on ? "page" : undefined}
                    className={`relative flex w-full flex-col items-center gap-0.5 py-2 text-xs font-semibold ${
                      on ? "text-green-700" : "text-gray-500"
                    }`}
                  >
                    {on && (
                      <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-green-600" />
                    )}
                    <span className="relative">
                      <Icon size={22} />
                      {!!t.badge && (
                        <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
                          {t.badge}
                        </span>
                      )}
                    </span>
                    {t.label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}