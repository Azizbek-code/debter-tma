export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

export interface SkeletonProps {
  count?: number;
  className?: string;
}

export function SkeletonList({ count = 3, className = '' }: SkeletonProps) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl p-4 shadow-card flex items-center gap-3"
        >
          <Skeleton className="w-11 h-11 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="px-5 pt-6 pb-28 space-y-4 page-transition">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-10 rounded-full" />
      </div>

      <div className="relative overflow-hidden rounded-[24px] bg-slate-800 p-6 shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-slate-900 to-slate-800 opacity-50"></div>
        <div className="relative z-10">
          <div className="flex justify-between items-center mb-1">
            <Skeleton className="h-3 w-20 bg-slate-600/50" />
            <Skeleton className="h-5 w-5 rounded-md bg-slate-600/50" />
          </div>
          <div className="mb-8 mt-1">
            <Skeleton className="h-10 w-48 bg-slate-600/50" />
          </div>
          <div className="flex items-center justify-between pt-4 border-t border-slate-600/30">
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-16 bg-slate-600/50" />
              <Skeleton className="h-5 w-24 bg-slate-600/50" />
            </div>
            <div className="w-[1px] h-8 bg-slate-600/30"></div>
            <div className="flex flex-col items-end gap-1.5">
              <Skeleton className="h-3 w-16 bg-slate-600/50" />
              <Skeleton className="h-5 w-24 bg-slate-600/50" />
            </div>
          </div>
        </div>
      </div>

      <SkeletonList count={3} />
    </div>
  );
}

export default Skeleton;
