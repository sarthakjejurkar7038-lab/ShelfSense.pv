import type { ReactNode } from "react";

export const rupees = (value: string | number) =>
  "₹" +
  Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export function expiryText(days: number) {
  if (days <= 0) return "Expires today";
  if (days === 1) return "Expires tomorrow";
  return `${days} days left`;
}

// Colour strip on the left edge of a deal: the closer to expiry, the redder.
export function freshEdge(days: number) {
  if (days <= 1) return "border-l-red-600";
  if (days <= 3) return "border-l-orange-500";
  return "border-l-green-600";
}

const TONES = {
  green: "bg-green-100 text-green-800",
  red: "bg-red-100 text-red-700",
  orange: "bg-orange-100 text-orange-800",
  yellow: "bg-yellow-100 text-yellow-800",
  blue: "bg-sky-100 text-sky-800",
  gray: "bg-gray-100 text-gray-700",
} as const;

export type Tone = keyof typeof TONES;

const LABELS: Record<string, string> = {
  URGENT: "Urgent",
  DISCOUNT: "Discount now",
  WATCH: "Watch",
  NORMAL: "Fine",
  EXPIRED: "Expired",
};

export function statusLabel(status: string) {
  return (
    LABELS[status] ?? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
  );
}

export function statusTone(status: string): Tone {
  switch (status.toUpperCase()) {
    case "URGENT":
      return "red";
    case "DISCOUNT":
      return "orange";
    case "WATCH":
      return "yellow";
    case "NORMAL":
    case "COMPLETED":
    case "APPROVED":
    case "ACTIVE":
    case "RESOLVED":
      return "green";
    case "RESERVED":
    case "PENDING":
    case "OPEN":
      return "blue";
    default:
      return "gray";
  }
}

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

const ALERTS = {
  success: "border-green-200 bg-green-50 text-green-900",
  error: "border-red-200 bg-red-50 text-red-800",
  warn: "border-amber-200 bg-amber-50 text-amber-900",
  info: "border-sky-200 bg-sky-50 text-sky-900",
} as const;

export function Alert({
  kind = "info",
  children,
}: {
  kind?: keyof typeof ALERTS;
  children: ReactNode;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${ALERTS[kind]}`}
    >
      {children}
    </div>
  );
}

export function Section({
  title,
  hint,
  action,
  children,
  className = "",
}: {
  title?: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-lg font-semibold text-ink">{title}</h2>}
            {hint && <p className="text-sm text-gray-500">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel border-dashed px-5 py-10 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-gray-500">{hint}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function PageLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div
        role="status"
        aria-label="Loading"
        className="h-8 w-8 animate-spin rounded-full border-4 border-green-200 border-t-green-600"
      />
    </div>
  );
}

export function Wordmark({ light = false }: { light?: boolean }) {
  return (
    <span
      className={`text-2xl font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}
    >
      Shelf<span className={light ? "text-green-200" : "text-green-600"}>Sense</span>
    </span>
  );
}