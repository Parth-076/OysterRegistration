import { useState, useEffect, useRef } from 'react';

function useScrollReveal(threshold = 0.02) {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold, rootMargin: '0px 0px 40px 0px' }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold]);

  return { ref, isVisible };
}

function PhotoCard({ item, index }) {
  const { ref, isVisible } = useScrollReveal(0.02);
  const [imgSrc, setImgSrc] = useState(item.src);

  const handleError = () => {
    if (item.placeholder) {
      setImgSrc(item.placeholder);
    } else {
      setImgSrc(
        `https://placehold.co/1200x800/18181b/ffffff?text=${encodeURIComponent(
          item.title || 'Event Photo'
        )}`
      );
    }
  };

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: `${(index % 3) * 120}ms`,
        transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`group relative rounded-xl overflow-hidden border border-neutral-800/80 bg-neutral-900 shadow-md transition-all duration-1000 select-none min-h-[160px] hover:border-amber-500/50 hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(245,166,35,0.18)] will-change-transform transform-gpu ${
        isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-95'
      }`}
    >
      <div
        className="bg-neutral-900 relative overflow-hidden w-full"
        style={{ aspectRatio: String(item.aspectRatio || 16 / 10) }}
      >
        <img
          alt={item.alt}
          src={imgSrc}
          onError={handleError}
          loading="lazy"
          style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
          className="w-full h-full object-cover opacity-100 transition-transform duration-1000 group-hover:scale-105 block will-change-transform transform-gpu"
        />
      </div>
    </div>
  );
}

export default function ImageGallery({ items, className = '' }) {
  if (!items || items.length === 0) return null;

  return (
    <div className={`relative flex w-full flex-col gap-4 py-2 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item, index) => (
          <PhotoCard key={item.id} item={item} index={index} />
        ))}
      </div>
    </div>
  );
}
