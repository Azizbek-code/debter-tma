import { ReactNode, useEffect, useRef } from 'react';

interface VoiceEntryCarouselProps {
  activeIndex: number;
  onIndexChange: (index: number) => void;
  children: ReactNode[];
}

export default function VoiceEntryCarousel({ activeIndex, onIndexChange, children }: VoiceEntryCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTo({ left: activeIndex * el.clientWidth, behavior: 'smooth' });
  }, [activeIndex]);

  function handleScroll() {
    const el = containerRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== activeIndex) onIndexChange(i);
  }

  return (
    <div>
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="overflow-x-auto snap-x snap-mandatory scrollbar-hide"
        style={{ scrollbarWidth: 'none' }}
      >
        <div ref={trackRef} className="flex">
          {children.map((child, i) => (
            <div key={i} className="w-full shrink-0 snap-center">
              {child}
            </div>
          ))}
        </div>
      </div>

      {children.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {children.map((_, i) => (
            <button
              key={i}
              onClick={() => onIndexChange(i)}
              aria-label={`Slayd ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === activeIndex ? 'w-6 bg-primary' : 'w-2 bg-ink-faint/40'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}