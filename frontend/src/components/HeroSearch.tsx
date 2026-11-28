import { HeartHandshake, Search, ShieldCheck } from "lucide-react";

interface HeroSearchProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenTipModal: () => void;
}

export function HeroSearch({ searchQuery, onSearchChange, onOpenTipModal }: HeroSearchProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Server-verified Pi micro-commerce
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Digital drops &amp; creator tips, unlocked in one tap with Pi.
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            Browse curated templates, checklists, vector assets, and engineering prompt packs built by Pioneers. Pay
            with Test Pi in Sandbox and download immediately.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
          <button
            type="button"
            onClick={onOpenTipModal}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            Send a Creator Tip
          </button>
          <p className="text-xs font-medium text-slate-500">Instant entitlement persisted in SQLite</p>
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="drop-search" className="sr-only">
          Search digital drops or creators
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="drop-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search templates, checklists, SVG packs, or @creator..."
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-slate-50 pr-4 pl-12 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </div>
    </section>
  );
}
