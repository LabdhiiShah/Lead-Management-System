"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setError("Please enter your username.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data: resolvedEmail, error: lookupError } = await supabase.rpc(
        "get_email_by_username",
        { p_username: trimmedUsername }
      );

      if (lookupError) {
        setError(lookupError.message);
        return;
      }

      if (!resolvedEmail || typeof resolvedEmail !== "string") {
        setError("Invalid username or password.");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

      if (signInError) {
        setError("Invalid username or password.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] px-4 sm:px-6 lg:px-10 py-6 flex flex-col justify-center">
      {/* Top Floating Pill Bar */}
      <header className="max-w-6xl w-full mx-auto mb-5 rounded-full bg-cream border border-cream-border/80 px-6 py-3.5 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <svg
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="w-6 h-6 shrink-0"
          >
            <path
              d="M7 22L16 10L25 22"
              stroke="#511919"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M11.5 22L16 15.5L20.5 22"
              stroke="#C08552"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="font-serif text-sm sm:text-base font-semibold tracking-[0.2em] text-mahogany uppercase">
            LeadFlow
          </span>
        </div>

        <Link
          href="/register"
          className="font-serif text-[11px] sm:text-xs font-semibold tracking-[0.16em] text-coffee hover:text-mahogany uppercase transition-colors"
        >
          Create Account
        </Link>
      </header>

      {/* Main Cream Split Container */}
      <main className="max-w-6xl w-full mx-auto rounded-3xl bg-cream border border-cream-border/80 px-6 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Welcome */}
        <div className="lg:col-span-6 space-y-5">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-wide leading-[1.15] text-mahogany uppercase">
            Welcome To
            <br />
            LeadFlow
          </h1>
          <p className="font-serif text-xs sm:text-sm tracking-[0.14em] leading-relaxed text-mahogany/85 uppercase max-w-md">
            Transform client outreach into lasting pipeline clarity &amp;
            measurable conversions
          </p>
        </div>

        {/* Right Mahogany Login Card */}
        <div className="lg:col-span-6 flex lg:justify-end">
          <div className="w-full max-w-md rounded-2xl bg-mahogany px-7 py-9 sm:px-9 sm:py-10 shadow-[0_18px_45px_rgba(58,16,16,0.24)] text-cream">
            <h2 className="font-serif text-2xl font-semibold tracking-[0.2em] text-center text-[#FAF6F0] uppercase mb-7">
              Login
            </h2>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="username"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-2 pl-2"
                >
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full rounded-full bg-cream px-5 py-3 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-2 pl-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-full bg-cream pl-5 pr-12 py-3 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-mahogany/75 hover:text-espresso transition cursor-pointer"
                  >
                    {showPassword ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-cream hover:bg-[#FAF6F0] px-6 py-3 font-serif text-xs font-semibold tracking-[0.2em] text-mahogany uppercase shadow-sm focus:outline-none focus:ring-2 focus:ring-caramel disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Signing In...
                    </>
                  ) : (
                    "Login"
                  )}
                </button>
              </div>
            </form>

            <p className="mt-6 text-center font-serif text-[11px] tracking-[0.14em] text-cream/80 uppercase">
              New here?{" "}
              <Link
                href="/register"
                className="text-cream font-semibold hover:text-caramel underline underline-offset-4 transition-colors"
              >
                Sign Up
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
