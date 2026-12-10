import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  Heart,
  Image as ImageIcon,
  ArrowUpRight,
  Sparkles,
  Calendar,
  MapPin,
  Gift,
  Palette,
} from "lucide-react";

export default async function DashboardOverviewPage() {
  const session = await getSession();

  // Find lean event metrics without loading large binary columns
  const event = await prisma.event
    .findFirst({
      where: session?.role === "SUPERADMIN" ? {} : { userId: session?.userId },
      orderBy: [{ guests: { _count: "desc" } }, { updatedAt: "desc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        eventDate: true,
        venueName: true,
        guests: {
          select: {
            id: true,
            name: true,
            category: true,
            rsvpStatus: true,
            attendeesCount: true,
            maxGuests: true,
            invitationCode: true,
            tableNumber: true,
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { wishes: true, gifts: true },
        },
        media: {
          select: { mediaType: true },
        },
      },
    })
    .catch(() => null);

  if (!event) {
    return (
      <div className="p-8 sm:p-12 bg-white rounded-3xl border border-stone-200/80 shadow-card text-center max-w-xl mx-auto mt-8">
        <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 text-[#AA7C11] flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-6 h-6" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-[#2C2A29] mb-2">
          No Wedding Event Found
        </h2>
        <p className="text-sm text-stone-500 mb-6">
          Please create or configure your wedding celebration details first.
        </p>
        <Link
          href="/dashboard/event"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-[#AA7C11] to-[#D4AF37] text-white text-xs font-semibold shadow-sm"
        >
          <span>Setup Event Details</span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const guests = event.guests;
  const totalGuests = guests.length;
  const attendingGuests = guests.filter((g) => g.rsvpStatus === "ATTENDING");
  const declinedGuests = guests.filter((g) => g.rsvpStatus === "DECLINED");
  const pendingGuests = guests.filter((g) => g.rsvpStatus === "PENDING");

  const totalHeadcount = attendingGuests.reduce(
    (acc, curr) => acc + curr.attendeesCount,
    0
  );
  const attendanceRate =
    totalGuests > 0 ? Math.round((attendingGuests.length / totalGuests) * 100) : 0;
  const pendingRate =
    totalGuests > 0 ? Math.round((pendingGuests.length / totalGuests) * 100) : 0;
  const declinedRate = Math.max(0, 100 - attendanceRate - pendingRate);

  const totalPhotos = event.media.filter((m) => m.mediaType === "PHOTO").length;
  const totalVideos = event.media.filter((m) => m.mediaType === "VIDEO").length;

  const eventDateObj = new Date(event.eventDate);
  const now = new Date();
  const diffDays = Math.ceil(
    (eventDateObj.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  const formattedDate = isNaN(eventDateObj.getTime())
    ? ""
    : eventDateObj.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn max-w-7xl mx-auto">
      {/* Hero Summary Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C1815] via-[#28211B] to-[#171310] text-[#F8F3E6] p-6 sm:p-8 border border-[#D4AF37]/25 shadow-luxury-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 85% 15%, rgba(212,175,55,0.3), transparent 50%), repeating-linear-gradient(45deg, rgba(212,175,55,0.05) 0 1px, transparent 1px 40px)",
          }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[#F3E5AB] text-[11px] font-semibold uppercase tracking-wider">
                <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                <span>Wedding Command Center</span>
              </span>
              {!isNaN(diffDays) && (
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/10 text-xs font-medium text-white/90">
                  {diffDays > 0
                    ? `${diffDays} days remaining`
                    : diffDays === 0
                      ? "Today is the Wedding Day!"
                      : "Celebration Completed"}
                </span>
              )}
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight">
              {event.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#DED7C6]/85">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#E6C469]" />
                <span>{formattedDate}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#E6C469]" />
                <span>{event.venueName}</span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/dashboard/guests"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#D4AF37] to-[#AA7C11] text-white text-xs font-semibold shadow-sm hover:brightness-110 transition-all"
            >
              <Users className="w-4 h-4" />
              <span>Manage Guests</span>
            </Link>
            <Link
              href="/dashboard/event"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold transition-all"
            >
              <Palette className="w-4 h-4 text-[#F3E5AB]" />
              <span>Theme &amp; Schedule</span>
            </Link>
            <Link
              href={
                guests.length > 0
                  ? `/invite/${event.slug}?code=${encodeURIComponent(
                      guests[0].invitationCode
                    )}`
                  : `/invite/${event.slug}`
              }
              target="_blank"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white text-[#2C2A29] hover:bg-[#FAF8F5] text-xs font-semibold shadow-sm transition-all"
            >
              <span>{guests.length > 0 ? "Live Guest Pass" : "Live Preview"}</span>
              <ArrowUpRight className="w-4 h-4 text-[#AA7C11]" />
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {/* Total Guests */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200/80 shadow-card hover:border-[#D4AF37]/45 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Total Invitations
            </span>
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/12 flex items-center justify-center text-[#AA7C11]">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl sm:text-4xl font-bold text-[#2C2A29] tabular-nums">
              {totalGuests}
            </span>
            <span className="text-xs text-stone-500 font-medium">Parties</span>
          </div>
          <p className="text-xs text-[#AA7C11] font-semibold mt-2.5">
            {totalHeadcount} confirmed seats reserved
          </p>
        </div>

        {/* Attending */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200/80 shadow-card hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Attending RSVPs
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-700">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl sm:text-4xl font-bold text-emerald-800 tabular-nums">
              {attendingGuests.length}
            </span>
            <span className="text-xs text-emerald-600 font-semibold">
              {attendanceRate}% confirmed
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${attendanceRate}%` }}
            />
          </div>
        </div>

        {/* Pending & Declined */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200/80 shadow-card hover:border-amber-300 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Pending / Declined
            </span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-700">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl sm:text-4xl font-bold text-[#2C2A29] tabular-nums">
              {pendingGuests.length}
            </span>
            <span className="text-xs text-amber-600 font-medium">Awaiting reply</span>
          </div>
          <p className="text-xs text-stone-500 mt-2.5">
            {declinedGuests.length} declined · {pendingRate}% pending
          </p>
        </div>

        {/* Wishes & Media */}
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-stone-200/80 shadow-card hover:border-rose-200 transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Wishes &amp; Gallery
            </span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600">
              <Heart className="w-5 h-5 fill-rose-500" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-3xl sm:text-4xl font-bold text-[#2C2A29] tabular-nums">
              {event._count.wishes}
            </span>
            <span className="text-xs text-stone-500 font-medium">
              Blessings · {event._count.gifts} Gifts
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-2.5">
            {totalPhotos} photos · {totalVideos} videos uploaded
          </p>
        </div>
      </section>

      {/* Activity + Quick Shortcuts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
        {/* Recent Guest RSVP Activity */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-5 sm:p-7 border border-stone-200/80 shadow-card flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#2C2A29]">
                Recent Guest RSVP Activity
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                បញ្ជីការឆ្លើយតបថ្មីៗរបស់ភ្ញៀវកិត្តិយស
              </p>
            </div>
            <Link
              href="/dashboard/guests"
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#FAF8F5] border border-stone-200 hover:border-[#D4AF37] text-xs font-semibold text-[#AA7C11] transition-colors"
            >
              <span>All Guests ({totalGuests})</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Stacked RSVP Health Bar */}
          {totalGuests > 0 && (
            <div className="mb-5 p-3.5 rounded-2xl bg-[#FAF8F5] border border-stone-200/70">
              <div className="flex items-center justify-between text-[11px] font-medium text-stone-600 mb-2">
                <span>RSVP Breakdown</span>
                <span>
                  {attendingGuests.length} Attending · {pendingGuests.length} Pending ·{" "}
                  {declinedGuests.length} Declined
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden flex">
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: `${attendanceRate}%` }}
                />
                <div
                  className="bg-amber-400 h-full"
                  style={{ width: `${pendingRate}%` }}
                />
                <div
                  className="bg-stone-400 h-full"
                  style={{ width: `${declinedRate}%` }}
                />
              </div>
            </div>
          )}

          {guests.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              No guests added yet.{" "}
              <Link
                href="/dashboard/guests"
                className="text-[#AA7C11] font-semibold underline"
              >
                Add your first guest
              </Link>
            </div>
          ) : (
            <>
              {/* Mobile Guest Cards */}
              <div className="sm:hidden space-y-2.5">
                {guests.slice(0, 6).map((g) => (
                  <div
                    key={g.id}
                    className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-stone-200/70 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#2C2A29] truncate">
                        {g.name}
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-stone-500">
                        <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-[#AA7C11] font-medium">
                          {g.category}
                        </span>
                        <span>
                          {g.attendeesCount}/{g.maxGuests} seats
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {g.rsvpStatus === "ATTENDING" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Attending
                        </span>
                      )}
                      {g.rsvpStatus === "DECLINED" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 text-[11px] font-semibold">
                          <XCircle className="w-3 h-3" /> Declined
                        </span>
                      )}
                      {g.rsvpStatus === "PENDING" && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold">
                          <Clock className="w-3 h-3" /> Pending
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-400 uppercase tracking-wider text-[11px]">
                      <th className="pb-3 font-semibold">Guest Name</th>
                      <th className="pb-3 font-semibold">Category</th>
                      <th className="pb-3 font-semibold">RSVP Status</th>
                      <th className="pb-3 font-semibold">Seats</th>
                      <th className="pb-3 font-semibold text-right">Pass Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {guests.slice(0, 6).map((g) => (
                      <tr
                        key={g.id}
                        className="hover:bg-[#FAF8F5]/80 transition-colors"
                      >
                        <td className="py-3.5 pr-3 font-semibold text-[#2C2A29]">
                          <div>{g.name}</div>
                          {g.tableNumber && (
                            <div className="text-[10px] text-stone-400 font-normal">
                              Table: {g.tableNumber}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pr-3">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#D4AF37]/30 text-[#AA7C11] text-[10px] font-semibold">
                            {g.category}
                          </span>
                        </td>
                        <td className="py-3.5 pr-3">
                          {g.rsvpStatus === "ATTENDING" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Attending
                            </span>
                          )}
                          {g.rsvpStatus === "DECLINED" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 font-semibold text-[11px]">
                              <XCircle className="w-3.5 h-3.5" /> Declined
                            </span>
                          )}
                          {g.rsvpStatus === "PENDING" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold text-[11px]">
                              <Clock className="w-3.5 h-3.5" /> Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pr-3 text-stone-700 font-semibold tabular-nums">
                          {g.attendeesCount} / {g.maxGuests}
                        </td>
                        <td className="py-3.5 text-right">
                          <span className="px-2 py-1 rounded-lg bg-stone-100 font-mono text-[11px] text-stone-600">
                            {g.invitationCode}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Right Col: Quick Shortcuts */}
        <div className="bg-white rounded-3xl p-5 sm:p-7 border border-stone-200/80 shadow-card space-y-5 h-fit">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#2C2A29]">
              Quick Shortcuts
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              ផ្លូវកាត់ទៅកាន់ការកំណត់សំខាន់ៗ
            </p>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/dashboard/guests"
              className="w-full p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F3E5AB]/30 border border-stone-200/70 hover:border-[#D4AF37]/50 flex items-center justify-between text-xs font-semibold text-[#2C2A29] transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#AA7C11] group-hover:scale-105 transition-transform shrink-0">
                  <Users className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="truncate">Add &amp; Share Invites</div>
                  <div className="text-[10px] text-stone-400 font-normal">
                    បន្ថែម និងផ្ញើលីងភ្ញៀវ
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-[#AA7C11] shrink-0" />
            </Link>

            <Link
              href="/dashboard/event"
              className="w-full p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F3E5AB]/30 border border-stone-200/70 hover:border-[#D4AF37]/50 flex items-center justify-between text-xs font-semibold text-[#2C2A29] transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#AA7C11] group-hover:scale-105 transition-transform shrink-0">
                  <Palette className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="truncate">Customize Theme &amp; Details</div>
                  <div className="text-[10px] text-stone-400 font-normal">
                    កែប្រែម៉ូដ និងព័ត៌មានកម្មវិធី
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-[#AA7C11] shrink-0" />
            </Link>

            <Link
              href="/dashboard/media"
              className="w-full p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F3E5AB]/30 border border-stone-200/70 hover:border-[#D4AF37]/50 flex items-center justify-between text-xs font-semibold text-[#2C2A29] transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#AA7C11] group-hover:scale-105 transition-transform shrink-0">
                  <ImageIcon className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="truncate">Photos &amp; Videos</div>
                  <div className="text-[10px] text-stone-400 font-normal">
                    បង្ហោះរូបភាព និងវីដេអូ
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-[#AA7C11] shrink-0" />
            </Link>

            <Link
              href="/dashboard/gifts"
              className="w-full p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F3E5AB]/30 border border-stone-200/70 hover:border-[#D4AF37]/50 flex items-center justify-between text-xs font-semibold text-[#2C2A29] transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#AA7C11] group-hover:scale-105 transition-transform shrink-0">
                  <Gift className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="truncate">Wedding Gift Ledger</div>
                  <div className="text-[10px] text-stone-400 font-normal">
                    កត់ត្រាចំណងដៃ ({event._count.gifts})
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-[#AA7C11] shrink-0" />
            </Link>

            <Link
              href="/dashboard/wishes"
              className="w-full p-3.5 rounded-2xl bg-[#FAF8F5] hover:bg-[#F3E5AB]/30 border border-stone-200/70 hover:border-[#D4AF37]/50 flex items-center justify-between text-xs font-semibold text-[#2C2A29] transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#AA7C11] group-hover:scale-105 transition-transform shrink-0">
                  <Heart className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="truncate">Moderate Wishes</div>
                  <div className="text-[10px] text-stone-400 font-normal">
                    ពិនិត្យពាក្យជូនពរ ({event._count.wishes})
                  </div>
                </div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-[#AA7C11] shrink-0" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
