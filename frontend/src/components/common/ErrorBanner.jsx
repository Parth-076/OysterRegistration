import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({ message, onRetry = null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="border border-black border-l-4 bg-neutral-100 text-black px-4 py-3 rounded-r-md flex items-start justify-between gap-4"
    >
      <div className="flex items-start gap-2.5 text-sm">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-black" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold underline underline-offset-4 hover:text-neutral-600 shrink-0 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
