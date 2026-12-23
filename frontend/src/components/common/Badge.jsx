export default function Badge({ children, variant = 'outline', className = '' }) {
  const variants = {
    solid: 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white border border-transparent',
    outline: 'bg-[#141417] text-[#f0eff4] border border-white/15',
    subtle: 'bg-[#1c1c21] text-zinc-300 border border-white/10',
    dark: 'bg-black text-[#f5a623] border border-[#f5a623]/30',
    dashed: 'bg-[#141417] text-zinc-400 border border-dashed border-white/20',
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
