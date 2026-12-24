export default function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center gap-3 text-white/60">
      <div className="h-6 w-6 border-2 border-white/20 border-t-orange-500 rounded-full animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
