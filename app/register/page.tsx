"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isValidGmail } from "@/lib/validation";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const rawUsername = username.trim();
    const normalizedUsername = rawUsername.toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedUsername || /\s/.test(normalizedUsername)) {
      setError("Please enter a valid username without spaces.");
      return;
    }

    if (!isValidGmail(normalizedEmail)) {
      setError("Email must be a valid @gmail.com address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      // Check unique username before calling supabase.auth.signUp
      const { data: existingEmail, error: usernameCheckError } =
        await supabase.rpc("get_email_by_username", {
          p_username: normalizedUsername,
        });

      if (usernameCheckError) {
        setError(usernameCheckError.message);
        return;
      }

      if (existingEmail) {
        setError("Username is already taken.");
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            full_name: rawUsername,
            username: normalizedUsername,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (!data.user) {
        setError("Registration succeeded, but no user record was returned.");
        return;
      }

      const { error: profileError } = await supabase.from("profiles").insert({
        id: data.user.id,
        full_name: rawUsername,
        username: normalizedUsername,
        role: "employee",
      });

      if (profileError) {
        setError(
          `Account created, but failed to save profile: ${profileError.message}`
        );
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
          href="/login"
          className="font-serif text-[11px] sm:text-xs font-semibold tracking-[0.16em] text-coffee hover:text-mahogany uppercase transition-colors"
        >
          Back To Login
        </Link>
      </header>

      {/* Main Cream Split Container */}
      <main className="max-w-6xl w-full mx-auto rounded-3xl bg-cream border border-cream-border/80 px-6 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Editorial Welcome */}
        <div className="lg:col-span-6 space-y-5">
          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-wide leading-[1.15] text-mahogany uppercase">
            Join
            <br />
            LeadFlow
          </h1>
          <p className="font-serif text-xs sm:text-sm tracking-[0.14em] leading-relaxed text-mahogany/85 uppercase max-w-md">
            Create your workspace account to manage leads, track follow-ups,
            and collaborate with your team
          </p>
        </div>

        {/* Right Mahogany Sign Up Card */}
        <div className="lg:col-span-6 flex lg:justify-end">
          <div className="w-full max-w-md rounded-2xl bg-mahogany px-7 py-8 sm:px-9 sm:py-9 shadow-[0_18px_45px_rgba(58,16,16,0.24)] text-cream">
            <h2 className="font-serif text-2xl font-semibold tracking-[0.2em] text-center text-[#FAF6F0] uppercase mb-6">
              Sign Up
            </h2>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-1.5 pl-2"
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
                  placeholder="Choose a username"
                  className="w-full rounded-full bg-cream px-5 py-2.5 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-1.5 pl-2"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="w-full rounded-full bg-cream px-5 py-2.5 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-1.5 pl-2"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-full bg-cream pl-5 pr-12 py-2.5 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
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

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-[11px] font-semibold tracking-[0.14em] uppercase text-cream/90 mb-1.5 pl-2"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-full bg-cream pl-5 pr-12 py-2.5 text-sm text-espresso placeholder:text-coffee/65 focus:bg-[#FAF6F0] focus:outline-none focus:ring-2 focus:ring-caramel transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirm password"
                        : "Show confirm password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-mahogany/75 hover:text-espresso transition cursor-pointer"
                  >
                    {showConfirmPassword ? (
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
                      Creating Account...
                    </>
                  ) : (
                    "Create Account"
                  )}
                </button>
              </div>
            </form>

            <p className="mt-5 text-center font-serif text-[11px] tracking-[0.14em] text-cream/80 uppercase">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-cream font-semibold hover:text-caramel underline underline-offset-4 transition-colors"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
