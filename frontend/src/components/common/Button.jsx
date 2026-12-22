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
    primary: 'bg-black text-white border border-black hover:bg-neutral-800 disabled:bg-neutral-400 disabled:border-neutral-400',
    secondary: 'bg-white text-black border border-neutral-300 hover:border-black hover:bg-neutral-50 disabled:text-neutral-400 disabled:border-neutral-200',
    ghost: 'bg-transparent text-neutral-700 border border-transparent hover:bg-neutral-100 hover:text-black disabled:text-neutral-400',
    danger: 'bg-white text-black border border-black hover:bg-black hover:text-white disabled:opacity-50',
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
