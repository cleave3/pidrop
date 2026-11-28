import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "../stores/useToastStore";

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismissToast = useToastStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 pl-4"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === "success" ? CheckCircle2 : toast.tone === "error" ? AlertCircle : Info;
        const toneClasses =
          toast.tone === "success"
            ? "border-emerald-200 bg-white text-emerald-900"
            : toast.tone === "error"
              ? "border-red-200 bg-white text-red-900"
              : "border-blue-200 bg-white text-slate-900";

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-2xl border p-4 shadow-lg ${toneClasses}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs text-slate-600">{toast.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
