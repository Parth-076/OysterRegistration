export default function Badge({ children, variant = 'outline', className = '' }) {
  const variants = {
    solid: 'bg-orange-500 text-black font-semibold border border-orange-500',
    outline: 'bg-black text-white border border-white/25',
    subtle: 'bg-white/10 text-white/80 border border-white/15',
    dark: 'bg-black text-orange-400 border border-orange-500/40',
    dashed: 'bg-black text-white/60 border border-dashed border-white/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-medium tracking-wide uppercase rounded ${
        variants[variant] || variants.outline
      } ${className}`}
    >
      {children}
    </span>
  );
}
