import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/ui";

export function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/">
            <Wordmark />
          </Link>
          <Link href="/" className="text-sm font-semibold text-green-700 underline">
            Back to log in
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-gray-500">Last updated {updated}</p>
        <div className="mt-6 space-y-6 text-[17px] leading-relaxed text-gray-800">
          {children}
        </div>
        <p className="mt-10 flex gap-5 text-sm">
          <Link href="/terms" className="text-green-700 underline">
            Terms of Service
          </Link>
          <Link href="/privacy" className="text-green-700 underline">
            Privacy Policy
          </Link>
        </p>
      </main>
    </div>
  );
}