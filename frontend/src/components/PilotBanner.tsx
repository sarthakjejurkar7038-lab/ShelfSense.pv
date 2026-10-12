import Link from "next/link";

export function PilotBanner() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  const whatsapp = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP;
  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
      Pilot version. You may find mistakes.
      {(email || whatsapp) && " Need help? "}
      {email && (
        <a href={`mailto:${email}`} className="font-semibold underline">
          Email us
        </a>
      )}
      {email && whatsapp && " or "}
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          chat on WhatsApp
        </a>
      )}
    </div>
  );
}

export function SiteFooter() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return (
    <footer className="flex flex-wrap gap-x-5 gap-y-1 pt-6 text-xs text-gray-500">
      <Link href="/terms" className="underline">
        Terms of Service
      </Link>
      <Link href="/privacy" className="underline">
        Privacy Policy
      </Link>
      {email && (
        <a href={`mailto:${email}`} className="underline">
          Contact support
        </a>
      )}
    </footer>
  );
}