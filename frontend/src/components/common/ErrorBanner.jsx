import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({ message, onRetry = null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="border border-rose-500/30 border-l-4 border-l-rose-500 bg-rose-500/10 text-rose-200 px-4 py-3 rounded-r-lg flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-2.5 text-sm">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold text-white underline underline-offset-4 hover:text-[#f5a623] shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
