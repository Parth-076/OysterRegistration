export default function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
      <div className="h-6 w-6 border-2 border-white/15 border-t-[#f5a623] rounded-full animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
