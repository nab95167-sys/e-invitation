export default function DashboardLoading() {
  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-fadeIn">
      {/* Sleek Golden Progress Shimmer */}
      <div className="h-1 w-full bg-[#D4AF37]/15 rounded-full overflow-hidden">
        <div className="h-full bg-gradient-to-r from-[#AA7C11] via-[#F3E5AB] to-[#D4AF37] rounded-full animate-pulse w-3/4" />
      </div>

      {/* Hero Banner Skeleton */}
      <div className="p-6 sm:p-8 rounded-3xl bg-stone-900/90 border border-[#D4AF37]/20 space-y-4">
        <div className="h-5 w-44 bg-white/10 rounded-full animate-pulse" />
        <div className="h-9 w-72 bg-white/15 rounded-xl animate-pulse" />
        <div className="h-4 w-56 bg-white/10 rounded-full animate-pulse" />
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-6 rounded-3xl bg-white border border-stone-200/80 shadow-card space-y-3"
          >
            <div className="h-3 w-24 bg-stone-200/70 rounded-full animate-pulse" />
            <div className="h-8 w-20 bg-stone-200 rounded-xl animate-pulse" />
            <div className="h-2.5 w-32 bg-stone-100 rounded-full animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
