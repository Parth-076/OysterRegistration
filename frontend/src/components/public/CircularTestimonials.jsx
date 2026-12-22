import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

function calculateGap(width) {
  const minWidth = 600;
  const maxWidth = 1200;
  const minGap = 45;
  const maxGap = 65;
  if (width <= minWidth) return minGap;
  if (width >= maxWidth) return maxGap;
  return minGap + (maxGap - minGap) * ((width - minWidth) / (maxWidth - minWidth));
}

export default function CircularTestimonials({
  testimonials,
  autoplay = true,
  colors = {},
  fontSizes = {},
}) {
  const colorName = colors.name ?? '#ffffff';
  const colorCompany = colors.company ?? '#f5a623';
  const colorArrowBg = colors.arrowBackground ?? '#1f1f23';
  const colorArrowFg = colors.arrowForeground ?? '#ffffff';
  const colorArrowHoverBg = colors.arrowHoverBackground ?? '#f5a623';
  const fontSizeName = fontSizes.name ?? '1.75rem';
  const fontSizeCompany = fontSizes.company ?? '1.15rem';

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPrev, setHoverPrev] = useState(false);
  const [hoverNext, setHoverNext] = useState(false);
  const [containerWidth, setContainerWidth] = useState(1200);
  const [isAnimating, setIsAnimating] = useState(false);

  const imageContainerRef = useRef(null);
  const autoplayIntervalRef = useRef(null);

  const testimonialsLength = useMemo(() => testimonials.length, [testimonials]);
  const activeTestimonial = useMemo(
    () => testimonials[activeIndex],
    [activeIndex, testimonials]
  );

  useEffect(() => {
    setIsAnimating(true);
    const timer = setTimeout(() => setIsAnimating(false), 300);
    return () => clearTimeout(timer);
  }, [activeIndex]);

  useEffect(() => {
    function handleResize() {
      if (imageContainerRef.current) {
        setContainerWidth(imageContainerRef.current.offsetWidth);
      }
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (autoplay && testimonialsLength > 0) {
      autoplayIntervalRef.current = setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % testimonialsLength);
      }, 8000);
    }
    return () => {
      if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
    };
  }, [autoplay, testimonialsLength]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % testimonialsLength);
    if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
  }, [testimonialsLength]);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + testimonialsLength) % testimonialsLength);
    if (autoplayIntervalRef.current) clearInterval(autoplayIntervalRef.current);
  }, [testimonialsLength]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleNext, handlePrev]);

  function getImageStyle(index) {
    const gap = calculateGap(containerWidth);
    const maxStickUp = gap * 0.5;
    const isActive = index === activeIndex;
    const isLeft = (activeIndex - 1 + testimonialsLength) % testimonialsLength === index;
    const isRight = (activeIndex + 1) % testimonialsLength === index;

    const smoothEase = 'all 1.1s cubic-bezier(0.16, 1, 0.3, 1)';

    if (isActive) {
      return {
        zIndex: 3,
        opacity: 1,
        pointerEvents: 'auto',
        transform: 'translateX(0px) translateY(0px) scale(1) rotateY(0deg)',
        transition: smoothEase,
        filter: 'brightness(1) contrast(1)',
      };
    }
    if (isLeft) {
      return {
        zIndex: 2,
        opacity: 0.7,
        pointerEvents: 'auto',
        transform: `translateX(-${gap}px) translateY(-${maxStickUp}px) scale(0.86) rotateY(10deg)`,
        transition: smoothEase,
        filter: 'brightness(0.7) contrast(0.95)',
      };
    }
    if (isRight) {
      return {
        zIndex: 2,
        opacity: 0.7,
        pointerEvents: 'auto',
        transform: `translateX(${gap}px) translateY(-${maxStickUp}px) scale(0.86) rotateY(-10deg)`,
        transition: smoothEase,
        filter: 'brightness(0.7) contrast(0.95)',
      };
    }
    return {
      zIndex: 1,
      opacity: 0,
      pointerEvents: 'none',
      transform: 'scale(0.7)',
      transition: smoothEase,
      filter: 'brightness(0.5)',
    };
  }

  if (!testimonials || testimonials.length === 0) return null;

  return (
    <div className="w-full max-w-4xl mx-auto p-2 sm:p-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center">
        <div
          className="relative w-full max-w-[240px] sm:max-w-[300px] aspect-[4/5] [perspective:1000px] flex items-center justify-center mx-auto"
          ref={imageContainerRef}
        >
          {testimonials.map((testimonial, index) => (
            <div
              key={`${testimonial.name}-${index}`}
              className="absolute w-full h-full rounded-3xl overflow-hidden shadow-2xl border-2 border-white/10 bg-zinc-950 transition-all"
              style={getImageStyle(index)}
            >
              <img
                src={testimonial.src}
                alt={testimonial.name}
                className="w-full h-full object-cover object-top transition-transform duration-1000 ease-out hover:scale-105"
                onError={(e) => {
                  e.currentTarget.src = '/logo4.png';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
            </div>
          ))}
        </div>

        <div className="flex flex-col justify-between space-y-6 sm:space-y-8 min-h-[140px]">
          <div
            key={activeIndex}
            className={`flex flex-col gap-2.5 transition-opacity duration-300 ease-in-out ${
              isAnimating ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <h3
              className="font-extrabold tracking-tight"
              style={{ color: colorName, fontSize: fontSizeName }}
            >
              {activeTestimonial.name}
            </h3>

            <p
              className="font-bold tracking-wide"
              style={{ color: colorCompany, fontSize: fontSizeCompany }}
            >
              {activeTestimonial.companyName}
            </p>

            {activeTestimonial.quote && (
              <p className="text-zinc-300 text-sm leading-relaxed mt-2 italic border-l-2 border-amber-500/50 pl-3">
                &ldquo;{activeTestimonial.quote}&rdquo;
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-4 sm:pt-5 mt-6 sm:mt-8 border-t border-white/5">
            <button
              type="button"
              onClick={handlePrev}
              className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-500 shadow-md border border-white/10 hover:scale-110 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: hoverPrev ? colorArrowHoverBg : colorArrowBg,
                color: colorArrowFg,
              }}
              onMouseEnter={() => setHoverPrev(true)}
              onMouseLeave={() => setHoverPrev(false)}
              aria-label="Previous placed student"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="w-11 h-11 rounded-full flex items-center justify-center transition-all duration-500 shadow-md border border-white/10 hover:scale-110 active:scale-95 cursor-pointer"
              style={{
                backgroundColor: hoverNext ? colorArrowHoverBg : colorArrowBg,
                color: colorArrowFg,
              }}
              onMouseEnter={() => setHoverNext(true)}
              onMouseLeave={() => setHoverNext(false)}
              aria-label="Next placed student"
            >
              <ArrowRight className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 ml-2 flex-wrap">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  className={`h-2 rounded-full transition-all duration-700 cursor-pointer ${
                    i === activeIndex ? 'w-6 bg-amber-400' : 'w-2 bg-white/20 hover:bg-white/40'
                  }`}
                  aria-label={`Go to slide ${i + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
