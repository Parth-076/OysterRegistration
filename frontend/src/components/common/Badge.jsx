export default function Badge({ children, variant = 'outline', className = '' }) {
  const variants = {
    solid: 'bg-black text-white border border-black',
    outline: 'bg-white text-black border border-neutral-300',
    subtle: 'bg-neutral-100 text-neutral-800 border border-neutral-200',
    dark: 'bg-neutral-900 text-white border border-neutral-900',
    dashed: 'bg-white text-neutral-600 border border-dashed border-neutral-400',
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
