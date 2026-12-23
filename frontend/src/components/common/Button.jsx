export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  className = '',
  ...props
}) {
  const variants = {
    primary: 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white border border-transparent hover:opacity-90 shadow-[0_2px_14px_rgba(245,166,35,0.25)] disabled:opacity-45',
    secondary: 'bg-[#1c1c21] text-[#f0eff4] border border-white/15 hover:border-[#f5a623] hover:text-white disabled:opacity-45',
    ghost: 'bg-transparent text-zinc-300 border border-transparent hover:bg-white/10 hover:text-white disabled:opacity-45',
    danger: 'bg-rose-500/15 text-rose-300 border border-rose-500/35 hover:bg-rose-500 hover:text-white disabled:opacity-45',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-6 py-3 text-sm',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed ${
        variants[variant] || variants.primary
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      )}
      {children}
    </button>
  );
}
