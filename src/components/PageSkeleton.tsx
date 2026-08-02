function PageSkeleton() {
  return (
    <div className="px-5 pt-6 pb-28 space-y-4 page-transition">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="skeleton h-6 w-40" />
        <div className="skeleton h-10 w-10 rounded-full" />
      </div>

      {/* Card skeleton */}
      <div className="bg-white dark:bg-dark-card rounded-2xl p-5 shadow-card space-y-3">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-8 w-48" />
        <div className="flex gap-4 pt-3">
          <div className="skeleton h-4 w-20" />
          <div className="skeleton h-4 w-20" />
        </div>
      </div>

      {/* List skeleton */}
      <div className="space-y-2">
        {[1, 2, 3].map(i => (
          <div key={i} className="bg-white dark:bg-dark-card rounded-2xl p-4 shadow-card flex items-center gap-3">
            <div className="skeleton w-11 h-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-32" />
              <div className="skeleton h-3 w-20" />
            </div>
            <div className="skeleton h-5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default PageSkeleton;
