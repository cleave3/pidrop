import { Award, ExternalLink, Info } from "lucide-react";
import { useState } from "react";
import { CategoryFilter } from "./components/CategoryFilter";
import { CreatorPayoutsPanel } from "./components/CreatorPayoutsPanel";
import { DropCard } from "./components/DropCard";
import { DropDetailModal } from "./components/DropDetailModal";
import { HeroSearch } from "./components/HeroSearch";
import { Navbar } from "./components/Navbar";
import { PublishDropModal } from "./components/PublishDropModal";
import { DropsSkeleton, EmptyState, ErrorState } from "./components/StateViews";
import { TipCreatorModal } from "./components/TipCreatorModal";
import { ToastContainer } from "./components/ToastContainer";
import {
  useCreateDrop,
  useDownloadDrop,
  useDrops,
  useLibraryDrops,
  useTipLeaderboard,
} from "./hooks/useDrops";
import { usePiAuth } from "./hooks/usePiAuth";
import { usePiPayment } from "./hooks/usePiPayment";
import { getPiBrowserDirectUrl, isPiNetEnvironment } from "./services/piSdk";
import { useAuthStore } from "./stores/useAuthStore";
import { DigitalDrop } from "./types/domain";

export function App() {
  const user = useAuthStore((s) => s.user);
  const { signIn, isSigningIn, signOut } = usePiAuth();

  const [activeTab, setActiveTab] = useState<"store" | "library">("store");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDrop, setSelectedDrop] = useState<DigitalDrop | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [tipModalState, setTipModalState] = useState<{ open: boolean; username: string }>({
    open: false,
    username: "pidrop_studio",
  });

  const dropsQuery = useDrops(selectedCategory, searchQuery);
  const libraryQuery = useLibraryDrops();
  const leaderboardQuery = useTipLeaderboard();

  const createDropMutation = useCreateDrop(() => setPublishOpen(false));
  const downloadMutation = useDownloadDrop();
  const paymentMutation = usePiPayment(() => {
    setSelectedDrop(null);
    setTipModalState((prev) => ({ ...prev, open: false }));
  });

  const categories = dropsQuery.data?.categories ?? ["All", "Guides", "Templates", "Assets", "Prompts", "Tools"];
  const storefrontItems = dropsQuery.data?.items ?? [];
  const libraryItems = libraryQuery.data?.items ?? [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        user={user}
        isSigningIn={isSigningIn}
        onSignIn={() => signIn()}
        onSignOut={signOut}
        onOpenPublish={() => setPublishOpen(true)}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {isPiNetEnvironment() && (
          <div
            role="status"
            className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <p>
                You are viewing PiDrop via <strong>PiNet</strong>. Browsing works here, but Pi Payments require opening{" "}
                <span className="font-mono font-semibold">{window.location.origin}</span> directly inside{" "}
                <strong>Pi Browser</strong>.
              </p>
            </div>
            <a
              href={getPiBrowserDirectUrl()}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-amber-800"
            >
              Open in Pi Browser
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
        {activeTab === "store" ? (
          <>
            <HeroSearch
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenTipModal={() => setTipModalState({ open: true, username: "pidrop_studio" })}
            />

            <CategoryFilter
              categories={categories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />

            {dropsQuery.error ? (
              <ErrorState
                title="Could not load digital drops"
                error={dropsQuery.error}
                onRetry={() => dropsQuery.refetch()}
              />
            ) : dropsQuery.isLoading && !dropsQuery.data ? (
              <DropsSkeleton />
            ) : storefrontItems.length === 0 ? (
              <EmptyState
                title="No matching drops found"
                description="Try clearing your search filter or switching to All categories."
                actionLabel="Reset Filters"
                onAction={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
              />
            ) : (
              <section aria-label="Digital drop catalog" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {storefrontItems.map((drop) => (
                  <DropCard key={drop.id} drop={drop} onSelect={setSelectedDrop} />
                ))}
              </section>
            )}

            {leaderboardQuery.data && leaderboardQuery.data.items.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-orange-500" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-slate-900">Top Tipped Pioneer Creators</h2>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {leaderboardQuery.data.items.map((entry) => (
                    <div
                      key={entry.username}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
                    >
                      <span className="text-sm font-semibold text-slate-800">@{entry.username}</span>
                      <span className="text-sm font-bold text-orange-600">{entry.totalPiReceived} Pi</span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : !user ? (
          <EmptyState
            title="Sign in with Pi to open your Vault"
            description="Your unlocked drops, creator earnings, and downloads are tied securely to your Pioneer account."
            actionLabel="Sign in with Pi"
            onAction={() => signIn()}
          />
        ) : (
          <div className="space-y-6">
            <CreatorPayoutsPanel />

            {libraryQuery.error ? (
              <ErrorState
                title="Unable to load your Vault"
                error={libraryQuery.error}
                onRetry={() => libraryQuery.refetch()}
              />
            ) : libraryQuery.isLoading && !libraryQuery.data ? (
              <DropsSkeleton />
            ) : libraryItems.length === 0 ? (
              <EmptyState
                title="Your Vault is empty"
                description="Unlock any digital drop in the storefront with Pi to access instant downloads here."
                actionLabel="Browse Storefront"
                onAction={() => setActiveTab("store")}
              />
            ) : (
              <section aria-label="Unlocked library drops" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {libraryItems.map((drop) => (
                  <DropCard key={drop.id} drop={drop} onSelect={setSelectedDrop} />
                ))}
              </section>
            )}
          </div>
        )}
      </main>

      <DropDetailModal
        drop={selectedDrop}
        user={user}
        isPaying={paymentMutation.isPending}
        isDownloading={downloadMutation.isPending}
        onClose={() => setSelectedDrop(null)}
        onBuyDrop={(drop) => paymentMutation.mutate({ kind: "drop", dropId: drop.id })}
        onDownloadDrop={(drop) =>
          downloadMutation.mutate({ dropId: drop.id, fileName: drop.fileName })
        }
        onTipCreator={(username) => {
          setSelectedDrop(null);
          setTipModalState({ open: true, username });
        }}
        onSignIn={() => signIn()}
      />

      <PublishDropModal
        open={publishOpen}
        isSubmitting={createDropMutation.isPending}
        onClose={() => setPublishOpen(false)}
        onSubmit={(payload) => createDropMutation.mutate(payload)}
      />

      <TipCreatorModal
        open={tipModalState.open}
        initialUsername={tipModalState.username}
        user={user}
        isSubmitting={paymentMutation.isPending}
        onClose={() => setTipModalState((prev) => ({ ...prev, open: false }))}
        onSignIn={() => signIn()}
        onSendTip={({ recipientUsername, amountPi, note }) =>
          paymentMutation.mutate({ kind: "tip", recipientUsername, amountPi, note })
        }
      />

      <ToastContainer />
    </div>
  );
}

export default App;
