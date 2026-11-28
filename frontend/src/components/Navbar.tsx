import { BookOpen, LogIn, LogOut, Plus, Sparkles, Store } from "lucide-react";
import { PioneerUser } from "../types/domain";

interface NavbarProps {
  activeTab: "store" | "library";
  onChangeTab: (tab: "store" | "library") => void;
  user: PioneerUser | null;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenPublish: () => void;
}

export function Navbar({
  activeTab,
  onChangeTab,
  user,
  isSigningIn,
  onSignIn,
  onSignOut,
  onOpenPublish,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onChangeTab("store")}
            className="flex cursor-pointer items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-left">
              <span className="block text-base font-bold tracking-tight text-slate-900">PiDrop</span>
              <span className="block text-xs font-medium text-slate-500">Testnet Staging</span>
            </span>
          </button>

          <nav className="ml-2 hidden items-center gap-1 sm:flex" aria-label="Primary navigation">
            <button
              type="button"
              onClick={() => onChangeTab("store")}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors duration-200 ${
                activeTab === "store"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              Storefront
            </button>
            <button
              type="button"
              onClick={() => onChangeTab("library")}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors duration-200 ${
                activeTab === "library"
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              My Vault
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user && (
            <button
              type="button"
              onClick={onOpenPublish}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 transition-colors duration-200 hover:border-blue-400 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">List Drop</span>
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex min-h-[44px] items-center rounded-xl bg-slate-100 px-3 text-sm font-semibold text-slate-800">
                @{user.username}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out of PiDrop"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-orange-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {isSigningIn ? "Connecting Pi..." : "Sign in with Pi"}
            </button>
          )}
        </div>
      </div>

      <div className="flex border-t border-slate-100 px-4 py-1.5 sm:hidden" aria-label="Mobile navigation">
        <button
          type="button"
          onClick={() => onChangeTab("store")}
          className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold ${
            activeTab === "store" ? "bg-blue-50 text-blue-700" : "text-slate-600"
          }`}
        >
          <Store className="h-4 w-4" aria-hidden="true" />
          Storefront
        </button>
        <button
          type="button"
          onClick={() => onChangeTab("library")}
          className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm font-semibold ${
            activeTab === "library" ? "bg-blue-50 text-blue-700" : "text-slate-600"
          }`}
        >
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          My Vault
        </button>
      </div>
    </header>
  );
}
