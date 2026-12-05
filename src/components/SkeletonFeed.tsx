export function SkeletonFeed() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Scanning Reddit threads">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-lg overflow-hidden animate-pulse"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 lg:divide-x lg:divide-[var(--rf-border)]">
            <div className="lg:col-span-7 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="h-3.5 w-20 bg-[#E6E6E0] rounded" />
                <div className="h-3.5 w-24 bg-[#EFEFEA] rounded" />
                <div className="h-3.5 w-12 bg-[#EFEFEA] rounded" />
              </div>
              <div className="h-5 w-4/5 bg-[#E6E6E0] rounded" />
              <div className="space-y-2 pt-1">
                <div className="h-3.5 w-full bg-[#EFEFEA] rounded" />
                <div className="h-3.5 w-5/6 bg-[#EFEFEA] rounded" />
              </div>
              <div className="pt-4 mt-4 border-t border-[var(--rf-border)] flex justify-between">
                <div className="h-3 w-36 bg-[#EFEFEA] rounded" />
                <div className="h-3 w-20 bg-[#E6E6E0] rounded" />
              </div>
            </div>

            <div className="lg:col-span-5 p-5 sm:p-6 bg-[var(--rf-canvas)]/65 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-32 bg-[#E6E6E0] rounded" />
                <div className="h-3.5 w-12 bg-[#EFEFEA] rounded" />
              </div>
              <div className="h-24 w-full bg-[var(--rf-surface)] border border-[var(--rf-border)] rounded-md" />
              <div className="flex justify-between items-center">
                <div className="h-3 w-14 bg-[#EFEFEA] rounded" />
                <div className="h-7 w-24 bg-[#E6E6E0] rounded-md" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
