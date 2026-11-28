import { ArrowUpRight, CheckCircle2, Download, Lock } from "lucide-react";
import { DigitalDrop } from "../types/domain";

interface DropCardProps {
  drop: DigitalDrop;
  onSelect: (drop: DigitalDrop) => void;
}

export function DropCard({ drop, onSelect }: DropCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors duration-200 hover:border-blue-400">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
            {drop.category}
          </span>
          {drop.unlocked ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Unlocked
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1 text-xs font-bold text-orange-700">
              {drop.pricePi} Pi
            </span>
          )}
        </div>

        <h3 className="mt-3 text-lg font-bold leading-snug text-slate-900">{drop.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{drop.tagline}</p>

        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
          {drop.previewExcerpt}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="text-xs text-slate-500">
          <span className="block font-semibold text-slate-700">@{drop.creatorUsername}</span>
          <span>{drop.downloadCount} downloads</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(drop)}
          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            drop.unlocked
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-slate-900 text-white hover:bg-blue-600"
          }`}
        >
          {drop.unlocked ? (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Inspect
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </article>
  );
}
