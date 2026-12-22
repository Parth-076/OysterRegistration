export default function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-600">
      <div className="h-6 w-6 border-2 border-neutral-300 border-t-black rounded-full animate-spin" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
