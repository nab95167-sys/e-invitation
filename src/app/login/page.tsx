"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Heart,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
  Users,
  Palette,
  QrCode,
  ShieldCheck,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data.error ||
            (res.status === 401
              ? "អ៊ីមែល ឬ លេខសម្ងាត់មិនត្រឹមត្រូវ (Invalid email or password)."
              : `Login failed (${res.status})`)
        );
      }

      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      console.error("Login attempt error:", err);
      setError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C2A29] flex flex-col lg:flex-row">
      {/* Left Showcase Panel (Desktop Split Editorial Brand) */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden bg-gradient-to-br from-[#191512] via-[#251F19] to-[#14110E] text-[#F8F3E6] flex-col justify-between p-12 xl:p-16">
        {/* Subtle Gold Glow & Geometric Khmer Grid Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(212,175,55,0.22), transparent 55%), radial-gradient(circle at 80% 80%, rgba(170,124,17,0.18), transparent 50%), repeating-linear-gradient(45deg, rgba(212,175,55,0.06) 0 1px, transparent 1px 42px), repeating-linear-gradient(-45deg, rgba(212,175,55,0.06) 0 1px, transparent 1px 42px)",
          }}
        />

        {/* Brand Mark */}
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#D4AF37] via-[#E9CC74] to-[#AA7C11] flex items-center justify-center shadow-lg shadow-[#D4AF37]/20 group-hover:scale-105 transition-transform">
              <Heart className="w-5 h-5 text-[#191512] fill-[#191512]" />
            </div>
            <div>
              <span className="font-serif text-2xl font-bold tracking-wide text-white block leading-none">
                Royal<span className="text-[#E6C469]">Invite</span>
              </span>
              <span className="text-[11px] tracking-[0.18em] uppercase text-[#E6C469]/80 font-medium">
                Wedding Command Studio
              </span>
            </div>
          </Link>
        </div>

        {/* Hero Copy & Highlights */}
        <div className="relative z-10 my-auto py-10 max-w-lg">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-[#D4AF37]/30 text-[#F3E5AB] text-xs font-medium mb-6 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>សិរីសួស្ដីអាពាហ៍ពិពាហ៍ · Digital Wedding Platform</span>
          </div>

          <h1 className="font-serif text-4xl xl:text-5xl font-bold leading-[1.15] text-white tracking-tight">
            Craft &amp; Manage Your Royal Celebration.
          </h1>
          <p className="mt-4 text-sm xl:text-base text-[#DED7C6]/85 leading-relaxed">
            គ្រប់គ្រងបញ្ជីភ្ញៀវកិត្តិយស កាលវិភាគកម្មវិធី ស្ទីលស្រោមសំបុត្រ ការជូនពរ
            និងចំណងដៃឌីជីថល ក្នុងផ្ទាំងគ្រប់គ្រងតែមួយប្រកបដោយភាពងាយស្រួល និងថ្លៃថ្នូរ។
          </p>

          <div className="mt-8 space-y-3.5">
            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xs">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#E6C469] shrink-0">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Live Theme &amp; Envelope Sync
                </h3>
                <p className="text-xs text-[#DED7C6]/70 mt-0.5 leading-relaxed">
                  Customize colors, templates, wax seals, and ornaments synced directly to every guest link.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xs">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#E6C469] shrink-0">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Guest List, RSVPs &amp; Telegram Alerts
                </h3>
                <p className="text-xs text-[#DED7C6]/70 mt-0.5 leading-relaxed">
                  Track personalized invite passes, seating tables, headcounts, and instant responses.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 backdrop-blur-xs">
              <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#E6C469] shrink-0">
                <QrCode className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  QR Check-In &amp; Digital Gift Ledger
                </h3>
                <p className="text-xs text-[#DED7C6]/70 mt-0.5 leading-relaxed">
                  Welcome guests quickly at reception and record blessings &amp; wedding gifts cleanly.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="relative z-10 flex items-center justify-between text-xs text-[#DED7C6]/60 border-t border-white/10 pt-5">
          <span>Private Couple &amp; Organizer Portal</span>
          <span className="inline-flex items-center gap-1.5 text-[#E6C469]/90">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Encrypted Session</span>
          </span>
        </div>
      </aside>

      {/* Right Sign-In Form Surface */}
      <main className="flex-1 flex flex-col justify-center px-4 py-10 sm:px-8 lg:px-14 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="lg:hidden absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-[480px] bg-gradient-to-tr from-[#F3E5AB]/45 to-[#E8C5C8]/25 rounded-full blur-3xl pointer-events-none -z-10"
        />

        <div className="w-full max-w-[440px] mx-auto">
          {/* Compact Mobile Brand Header */}
          <div className="lg:hidden text-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2.5 group mb-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#D4AF37] to-[#F3E5AB] flex items-center justify-center shadow-luxury group-hover:scale-105 transition-transform">
                <Heart className="w-5 h-5 text-[#2C2A29] fill-[#2C2A29]" />
              </div>
              <span className="font-serif text-2xl font-bold tracking-wide text-[#2C2A29]">
                Royal<span className="text-[#AA7C11]">Invite</span>
              </span>
            </Link>
          </div>

          {/* Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-9 shadow-[0_20px_50px_-15px_rgba(24,21,18,0.1)] border border-stone-200/80">
            <div className="mb-7">
              <span className="inline-block text-[11px] font-bold uppercase tracking-[0.16em] text-[#AA7C11] mb-1.5">
                សូមស្វាគមន៍ · Portal Sign In
              </span>
              <h2 className="font-serif text-3xl font-bold tracking-tight text-[#2C2A29]">
                Sign in to Dashboard
              </h2>
              <p className="mt-1.5 text-sm text-[#3E444A]/75 leading-relaxed">
                Enter your organizer or couple credentials to manage your wedding invitation.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-6 p-3.5 rounded-2xl bg-red-50/90 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5 animate-fadeIn"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{error}</span>
              </div>
            )}

            <form className="space-y-5" onSubmit={handleLogin}>
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#3E444A] mb-1.5"
                >
                  អ៊ីមែល · Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@wedding.com"
                    className="block w-full pl-10 pr-4 py-3 bg-[#FAF8F5] border border-stone-200 rounded-2xl text-sm text-[#2C2A29] placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/35 focus:border-[#AA7C11] transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[#3E444A]"
                  >
                    លេខសម្ងាត់ · Password
                  </label>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="block w-full pl-10 pr-11 py-3 bg-[#FAF8F5] border border-stone-200 rounded-2xl text-sm text-[#2C2A29] placeholder-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/35 focus:border-[#AA7C11] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-stone-400 hover:text-[#AA7C11] transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#2C251F] via-[#3A3026] to-[#2C251F] hover:from-[#AA7C11] hover:via-[#C59B27] hover:to-[#9B6E0B] text-white font-semibold text-sm shadow-lg shadow-stone-900/15 hover:shadow-[#D4AF37]/25 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Command Center</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Security Footer */}
            <div className="mt-7 pt-5 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#3E444A]/80">
                <Lock className="w-3.5 h-3.5 text-[#AA7C11]" />
                <span>Encrypted Session · Protected Route</span>
              </span>
              <Link
                href="/"
                className="text-[#AA7C11] hover:underline font-medium"
              >
                View Public Site →
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
