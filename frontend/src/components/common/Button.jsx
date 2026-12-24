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
    primary: 'bg-orange-500 text-black font-semibold border border-orange-500 hover:bg-orange-400 hover:border-orange-400 disabled:opacity-45',
    secondary: 'bg-black text-white border border-white/20 hover:border-orange-500 hover:text-orange-400 disabled:opacity-45',
    ghost: 'bg-transparent text-white/70 border border-transparent hover:bg-white/10 hover:text-white disabled:opacity-45',
    danger: 'bg-black text-rose-400 border border-rose-500/40 hover:bg-rose-500 hover:text-white hover:border-rose-500 disabled:opacity-45',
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
