import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

export function DropsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading digital drops">
      {[1, 2, 3].map((item) => (
        <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
          <div className="h-6 w-20 rounded-lg bg-slate-200" />
          <div className="mt-4 h-6 w-3/4 rounded-lg bg-slate-200" />
          <div className="mt-2 h-4 w-full rounded bg-slate-100" />
          <div className="mt-1.5 h-4 w-5/6 rounded bg-slate-100" />
          <div className="mt-5 h-20 rounded-xl bg-slate-100" />
          <div className="mt-5 h-10 w-full rounded-xl bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  error: Error;
  onRetry?: () => void;
}

export function ErrorState({ title = "Unable to load content", error, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 p-8 text-center"
    >
      <AlertTriangle className="h-8 w-8 text-red-600" aria-hidden="true" />
      <h3 className="mt-3 text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{error.message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-slate-800"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try Again
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <Inbox className="h-9 w-9 text-slate-400" aria-hidden="true" />
      <h3 className="mt-3 text-lg font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-blue-700"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
