import { CheckCircle2, Download, FileText, HeartHandshake, Lock, X } from "lucide-react";
import { DigitalDrop, PioneerUser } from "../types/domain";

interface DropDetailModalProps {
  drop: DigitalDrop | null;
  user: PioneerUser | null;
  isPaying: boolean;
  isDownloading: boolean;
  onClose: () => void;
  onBuyDrop: (drop: DigitalDrop) => void;
  onDownloadDrop: (drop: DigitalDrop) => void;
  onTipCreator: (username: string) => void;
  onSignIn: () => void;
}

export function DropDetailModal({
  drop,
  user,
  isPaying,
  isDownloading,
  onClose,
  onBuyDrop,
  onDownloadDrop,
  onTipCreator,
  onSignIn,
}: DropDetailModalProps) {
  if (!drop) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drop-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {drop.category}
            </span>
            <h2 id="drop-modal-title" className="mt-2 text-xl font-bold text-slate-900">
              {drop.title}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              By <span className="font-semibold text-slate-700">@{drop.creatorUsername}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-700">{drop.description}</p>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <FileText className="h-4 w-4 text-blue-600" aria-hidden="true" />
            <span>{drop.fileName}</span>
            <span className="text-slate-400">({drop.fileSizeBytes} bytes)</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">{drop.previewExcerpt}</p>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {!user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-orange-600"
            >
              Sign in with Pi to Unlock ({drop.pricePi} Pi)
            </button>
          ) : drop.unlocked ? (
            <button
              type="button"
              disabled={isDownloading}
              onClick={() => onDownloadDrop(drop)}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isDownloading ? (
                "Preparing file..."
              ) : (
                <>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Unlocked File
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={isPaying}
              onClick={() => onBuyDrop(drop)}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPaying ? (
                "Confirming Pi Payment..."
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Unlock for {drop.pricePi} Pi
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onTipCreator(drop.creatorUsername)}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors duration-200 hover:border-blue-400 hover:bg-blue-50"
          >
            <HeartHandshake className="h-4 w-4 text-blue-600" aria-hidden="true" />
            Tip Creator
          </button>
        </div>

        {drop.unlocked && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Entitlement verified in your PiDrop vault.
          </p>
        )}
      </div>
    </div>
  );
}
