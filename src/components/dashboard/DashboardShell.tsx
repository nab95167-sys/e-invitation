"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SidebarNav, { DASHBOARD_NAV_ITEMS } from "@/components/dashboard/SidebarNav";
import {
  Heart,
  LogOut,
  ExternalLink,
  Sparkles,
  Menu,
  X,
} from "lucide-react";

interface DashboardShellProps {
  children: React.ReactNode;
  session: {
    name: string;
    email: string;
    role: string;
  };
  eventSlug: string;
  eventTitle?: string;
}

const ROLE_STYLES: Record<string, string> = {
  SUPERADMIN: "bg-rose-50 text-rose-700 border-rose-200",
  COUPLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ORGANIZER: "bg-violet-50 text-violet-700 border-violet-200",
  GUEST: "bg-stone-100 text-stone-600 border-stone-200",
};

export default function DashboardShell({
  children,
  session,
  eventSlug,
  eventTitle,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close drawer on route change or Escape key
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentNav =
    DASHBOARD_NAV_ITEMS.find((item) =>
      item.href === "/dashboard"
        ? pathname === "/dashboard"
        : pathname.startsWith(item.href)
    ) || DASHBOARD_NAV_ITEMS[0];

  const initials = (session.name || "U")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const renderSidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="flex-1 overflow-y-auto">
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-stone-100 flex items-center justify-between shrink-0">
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="flex items-center gap-3 group"
          >
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#AA7C11] via-[#D4AF37] to-[#F3E5AB] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Heart className="w-4 h-4 text-[#2C2A29] fill-[#2C2A29]" />
            </div>
            <div>
              <span className="font-serif text-xl font-bold tracking-wide text-[#2C2A29] block leading-none">
                Royal<span className="text-[#AA7C11]">Invite</span>
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest text-stone-400">
                Studio Portal
              </span>
            </div>
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation menu"
              className="md:hidden p-2 rounded-xl text-stone-500 hover:bg-stone-100 hover:text-[#2C2A29]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* User Profile Card */}
        <div className="p-3.5 mx-3 mt-3 mb-1 rounded-2xl bg-[#FAF8F5] border border-[#D4AF37]/25">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2C251F] to-[#4A3D31] text-[#F3E5AB] font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-[#2C2A29] truncate">
                  {session.name}
                </span>
                <span
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                    ROLE_STYLES[session.role] || ROLE_STYLES.GUEST
                  }`}
                >
                  {session.role}
                </span>
              </div>
              <span className="text-[11px] text-stone-500 block truncate mt-0.5">
                {session.email}
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <SidebarNav userRole={session.role} onNavigate={onNavigate} />
      </div>

      {/* Bottom Footer Actions */}
      <div className="p-3.5 border-t border-stone-100 space-y-2 bg-white shrink-0">
        <Link
          href={`/invite/${eventSlug}`}
          target="_blank"
          onClick={onNavigate}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#2C251F] to-[#3A3026] hover:from-[#AA7C11] hover:to-[#C59B27] text-white text-xs font-semibold transition-all shadow-sm"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#F3E5AB]" />
            <span>Preview Guest Invite</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 opacity-85" />
        </Link>

        <form action="/api/auth/logout" method="POST">
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-stone-500 hover:text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out · ចាកចេញ</span>
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col md:flex-row">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden md:flex md:w-[272px] h-screen sticky top-0 bg-white border-r border-stone-200/80 flex-col justify-between shrink-0 z-30">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Sticky Top Bar */}
      <header className="md:hidden sticky top-0 z-40 h-16 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-1 rounded-xl bg-[#FAF8F5] border border-stone-200 text-[#2C2A29] hover:border-[#D4AF37] transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#2C2A29] truncate">
              {currentNav.name}
            </div>
            {currentNav.nameKm && (
              <div className="text-[10px] text-[#AA7C11] truncate">
                {currentNav.nameKm}
              </div>
            )}
          </div>
        </div>

        <Link
          href={`/invite/${eventSlug}`}
          target="_blank"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-white text-[11px] font-semibold shadow-xs shrink-0"
        >
          <span>Preview</span>
          <ExternalLink className="w-3 h-3" />
        </Link>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[290px] max-w-[85vw] h-full bg-white shadow-2xl flex flex-col justify-between z-10 animate-fadeIn">
            {renderSidebarBody(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Sticky Top Context Bar */}
        <header className="hidden md:flex sticky top-0 z-20 h-16 px-8 border-b border-stone-200/70 bg-[#FAF8F5]/90 backdrop-blur-md items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <span className="truncate font-medium text-[#2C2A29]">
                {eventTitle || "Wedding Celebration"}
              </span>
              <span className="text-stone-300">/</span>
              <span className="text-[#AA7C11] font-semibold">{currentNav.name}</span>
              {currentNav.nameKm && (
                <span className="text-stone-400">· {currentNav.nameKm}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={`/invite/${eventSlug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-stone-200 hover:border-[#D4AF37] text-[#2C2A29] text-xs font-semibold shadow-xs transition-all"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Live Invitation</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#AA7C11]" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
