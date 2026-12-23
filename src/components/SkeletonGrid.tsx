export function SkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-label="Loading items"
      aria-busy="true"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-surface rounded-[24px] overflow-hidden shadow-[var(--shadow-soft)] animate-pulse"
        >
          <div className="aspect-[4/3] bg-steel-100/70" />
          <div className="p-4 space-y-3">
            <div className="h-5 bg-steel-100 rounded-lg w-3/4" />
            <div className="h-3.5 bg-canvas rounded-lg w-1/2" />
            <div className="pt-2 flex items-center gap-2">
              <div className="h-11 bg-canvas rounded-xl flex-1" />
              <div className="h-11 bg-canvas rounded-xl flex-1" />
              <div className="h-11 bg-canvas rounded-xl flex-1" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
