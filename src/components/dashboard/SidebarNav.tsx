"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Image as ImageIcon,
  MessageSquare,
  ShieldAlert,
  ChevronRight,
  Lock,
  Gift,
  Tv,
  ShieldCheck,
} from "lucide-react";

interface SidebarNavProps {
  userRole?: string;
  onNavigate?: () => void;
}

export interface NavItem {
  name: string;
  nameKm?: string;
  href: string;
  icon: any;
  group: "management" | "studio" | "system";
  superadminOnly?: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  {
    name: "Overview",
    nameKm: "ទិដ្ឋភាពទូទៅ",
    href: "/dashboard",
    icon: LayoutDashboard,
    group: "management",
  },
  {
    name: "Guests & RSVPs",
    nameKm: "បញ្ជីភ្ញៀវ & RSVP",
    href: "/dashboard/guests",
    icon: Users,
    group: "management",
  },
  {
    name: "Wedding Gifts",
    nameKm: "កត់ចំណងដៃ",
    href: "/dashboard/gifts",
    icon: Gift,
    group: "management",
  },
  {
    name: "Event & Theme Studio",
    nameKm: "ព័ត៌មាន & ម៉ូដកម្មវិធី",
    href: "/dashboard/event",
    icon: Calendar,
    group: "studio",
  },
  {
    name: "Photos & Videos",
    nameKm: "រូបភាព & វីដេអូ",
    href: "/dashboard/media",
    icon: ImageIcon,
    group: "studio",
  },
  {
    name: "Guestbook Wishes",
    nameKm: "សៀវភៅជូនពរ",
    href: "/dashboard/wishes",
    icon: MessageSquare,
    group: "studio",
  },
  {
    name: "Live Projector Wall",
    nameKm: "បញ្ចាំងស្លាយមង្គលការ",
    href: "/live-wall",
    icon: Tv,
    group: "studio",
  },
  {
    name: "Manage User Roles",
    nameKm: "គ្រប់គ្រងអ្នកប្រើ & សិទ្ធិ",
    href: "/dashboard/users",
    icon: ShieldAlert,
    group: "system",
  },
  {
    name: "Security & Backup",
    nameKm: "សុវត្ថិភាព & ទិន្នន័យ",
    href: "/dashboard/settings",
    icon: ShieldCheck,
    group: "system",
  },
];

const GROUP_LABELS: Record<NavItem["group"], string> = {
  management: "Management · ការគ្រប់គ្រង",
  studio: "Design & Media · រចនា",
  system: "System & Access · ប្រព័ន្ធ",
};

export default function SidebarNav({ userRole, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [optimisticPath, setOptimisticPath] = useState<string | null>(null);

  useEffect(() => {
    setOptimisticPath(null);
  }, [pathname]);

  useEffect(() => {
    DASHBOARD_NAV_ITEMS.forEach((item) => {
      if (!item.superadminOnly || userRole === "SUPERADMIN") {
        router.prefetch(item.href);
      }
    });
  }, [router, userRole]);

  const activeRoute = optimisticPath || pathname;

  const handleLinkClick = (href: string, e: React.MouseEvent) => {
    if (onNavigate) onNavigate();
    if (pathname === href) {
      e.preventDefault();
      return;
    }
    setOptimisticPath(href);
  };

  const groups: NavItem["group"][] = ["management", "studio", "system"];

  return (
    <nav className="px-3 py-2 space-y-5" aria-label="Dashboard Navigation">
      {groups.map((groupKey) => {
        const items = DASHBOARD_NAV_ITEMS.filter((i) => i.group === groupKey);
        return (
          <div key={groupKey}>
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-stone-400">
              {GROUP_LABELS[groupKey]}
            </div>
            <div className="space-y-1">
              {items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/dashboard"
                    ? activeRoute === "/dashboard"
                    : activeRoute.startsWith(item.href);
                const isRestricted =
                  item.href === "/dashboard/users" &&
                  userRole !== "SUPERADMIN" &&
                  userRole !== "COUPLE";

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={(e) => handleLinkClick(item.href, e)}
                    onMouseEnter={() => {
                      try {
                        router.prefetch(item.href);
                      } catch (_) {}
                    }}
                    className={`group relative flex items-center justify-between px-3 py-2.5 rounded-2xl text-xs font-medium transition-all duration-150 ${
                      isActive
                        ? "bg-gradient-to-r from-[#D4AF37]/20 via-[#F3E5AB]/30 to-transparent text-[#2C2A29] font-semibold border border-[#D4AF37]/40 shadow-xs"
                        : "text-[#3E444A] hover:bg-stone-100/80 hover:text-[#2C2A29] border border-transparent"
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#AA7C11]"
                      />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? "bg-gradient-to-tr from-[#AA7C11] to-[#D4AF37] text-white shadow-xs"
                            : "bg-stone-100 text-[#AA7C11] group-hover:bg-[#D4AF37]/15"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex flex-col text-left min-w-0">
                        <span className="truncate leading-tight">{item.name}</span>
                        {item.nameKm && (
                          <span
                            className={`text-[10px] truncate leading-tight mt-0.5 ${
                              isActive ? "text-[#8C640B]" : "text-stone-400"
                            }`}
                          >
                            {item.nameKm}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 pl-1">
                      {isRestricted && (
                        <span
                          title="Requires Admin Privileges"
                          className="p-1 rounded-md bg-stone-100 text-stone-400 group-hover:text-amber-700 group-hover:bg-amber-50 transition-colors"
                        >
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      {isActive ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#AA7C11]" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-stone-300 opacity-0 group-hover:opacity-100 transition-opacity" />
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
