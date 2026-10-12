"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Wordmark } from "@/components/ui";
import { api, login, User } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [role, setRole] = useState<"customer" | "merchant">("customer");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password, role, accept_terms: agree }),
        });
      }
      await login(email, password);
      const me = await api<User>("/auth/me");
      if (me.role === "merchant") router.push("/merchant");
      else if (me.role === "customer") router.push("/customer");
      else router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="hidden bg-green-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Wordmark light />
        <div>
          <h1 className="max-w-md text-5xl font-bold leading-tight">
            Sell it before it expires.
          </h1>
          <p className="mt-4 max-w-md text-lg text-green-100">
            ShelfSense shows store owners which stock is close to its date, and helps
            them offer it at a fair price to people nearby.
          </p>

          <div className="panel mt-10 max-w-sm border-l-4 border-l-green-600 p-5 text-ink">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold leading-snug">Oat biscuits</p>
                <p className="text-sm text-gray-500">300 g</p>
                <p className="mt-1 text-sm font-semibold text-gray-700">6 weeks left</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-green-700">₹36</p>
                <p className="text-sm text-gray-400 line-through">₹50</p>
              </div>
            </div>
            <div className="mt-4">
              <span className="sticker">28% off</span>
            </div>
          </div>
        </div>
        <p className="text-sm text-green-200">Made for grocery, dairy and bakery stores.</p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 lg:min-h-0">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Wordmark />
            <h1 className="mt-4 text-3xl font-bold leading-tight">
              Sell it before it expires.
            </h1>
            <p className="mt-2 text-gray-600">
              Find fair-priced food near you, or sell stock that is close to its date.
            </p>
          </div>

          <h2 className="text-2xl font-bold">
            {mode === "login" ? "Log in" : "Create your account"}
          </h2>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "register" && (
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-gray-700">I am a</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["customer", "merchant"] as const).map((r) => (
                    <button
                      type="button"
                      key={r}
                      aria-pressed={role === r}
                      onClick={() => setRole(r)}
                      className={`rounded-lg border px-3 py-3 text-left text-sm font-semibold ${
                        role === r
                          ? "border-green-600 bg-green-50 text-green-800"
                          : "border-gray-300 bg-white text-gray-700"
                      }`}
                    >
                      {r === "customer" ? "Shopper" : "Store owner"}
                      <span className="block text-xs font-normal text-gray-500">
                        {r === "customer" ? "Find deals nearby" : "Sell stock close to its date"}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <label className="block text-sm font-semibold text-gray-700">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input mt-1 font-normal"
              />
            </label>

            <label className="block text-sm font-semibold text-gray-700">
              Password
              <span className="relative mt-1 block">
                <input
                  type={show ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input pr-12 font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-gray-500"
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            {mode === "register" && (
              <label className="flex items-start gap-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  required
                  checked={agree}
                  onChange={(e) => setAgree(e.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 accent-green-600"
                />
                <span>
                  I am 18 or older. I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-semibold text-green-700 underline">
                    Terms of Service
                  </Link>{" "}
                  and the{" "}
                  <Link href="/privacy" target="_blank" className="font-semibold text-green-700 underline">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
            )}

            {error && <Alert kind="error">{error}</Alert>}

            <button disabled={loading} className="btn btn-primary w-full">
              {loading ? "Please wait" : mode === "login" ? "Log in" : "Create account"}
            </button>
          </form>

          {mode === "login" && (
            <p className="mt-4 text-sm">
              <Link href="/forgot" className="font-semibold text-green-700 underline">
                Forgot password?
              </Link>
            </p>
          )}

          <p className="mt-6 text-sm text-gray-600">
            {mode === "login" ? "New to ShelfSense? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
              }}
              className="font-semibold text-green-700 underline"
            >
              {mode === "login" ? "Create an account" : "Log in"}
            </button>
          </p>

          <p className="mt-8 flex gap-5 text-xs text-gray-500">
            <Link href="/terms" className="underline">
              Terms of Service
            </Link>
            <Link href="/privacy" className="underline">
              Privacy Policy
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}