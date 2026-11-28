import { FormEvent, useState } from "react";
import { ArrowDownToLine, RefreshCw, ShieldAlert, Wallet } from "lucide-react";
import { usePayoutSummary, useReconcilePayout, useWithdrawPayout } from "../hooks/usePayouts";
import { ErrorState } from "./StateViews";

export function CreatorPayoutsPanel() {
  const summaryQuery = usePayoutSummary();
  const withdrawMutation = useWithdrawPayout();
  const reconcileMutation = useReconcilePayout();

  const [amountPi, setAmountPi] = useState("");
  const [memo, setMemo] = useState("");

  if (summaryQuery.error) {
    return (
      <ErrorState
        title="Unable to load Creator Payouts"
        error={summaryQuery.error}
        onRetry={() => summaryQuery.refetch()}
      />
    );
  }

  if (summaryQuery.isLoading && !summaryQuery.data) {
    return <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6" />;
  }

  const summary = summaryQuery.data;
  if (!summary) return null;

  const parsedAmount = Number(amountPi);
  const canWithdraw =
    summary.a2uConfigured &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= summary.minWithdrawalPi &&
    parsedAmount <= summary.availableBalancePi &&
    parsedAmount <= summary.maxSingleWithdrawalPi;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canWithdraw || withdrawMutation.isPending) return;
    const idempotencyKey =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `payout_${crypto.randomUUID()}`
        : `payout_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    withdrawMutation.mutate(
      {
        amountPi: parsedAmount,
        memo: memo.trim() || undefined,
        idempotencyKey,
      },
      {
        onSuccess: () => {
          setAmountPi("");
          setMemo("");
        },
      }
    );
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Creator earnings and payouts">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            Creator A2U Payouts
          </span>
          <h2 className="mt-2 text-xl font-bold text-slate-900">
            Available Earnings: <span className="text-orange-600">{summary.availableBalancePi} Pi</span>
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Earned from digital drop sales &amp; creator tips. Requires signing in with the{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5">wallet_address</code> scope.
          </p>
        </div>

        {summary.availableBalancePi >= summary.minWithdrawalPi && (
          <button
            type="button"
            onClick={() =>
              setAmountPi(String(Math.min(summary.availableBalancePi, summary.maxSingleWithdrawalPi)))
            }
            className="min-h-[44px] cursor-pointer self-start rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:self-center"
          >
            Fill Max ({Math.min(summary.availableBalancePi, summary.maxSingleWithdrawalPi)} Pi)
          </button>
        )}
      </div>

      {!summary.a2uConfigured && (
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Server A2U payout credentials (<code>PI_NETWORK_API_KEY</code> and <code>PI_WALLET_SEED</code>) are not
            configured yet on the backend.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="payout-amount" className="block text-xs font-semibold text-slate-700">
            Withdraw Amount (Pi)
          </label>
          <input
            id="payout-amount"
            type="number"
            step="0.01"
            min={summary.minWithdrawalPi}
            max={Math.min(summary.availableBalancePi, summary.maxSingleWithdrawalPi)}
            value={amountPi}
            onChange={(e) => setAmountPi(e.target.value)}
            placeholder={`Min ${summary.minWithdrawalPi} Pi`}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div>
          <label htmlFor="payout-memo" className="block text-xs font-semibold text-slate-700">
            Wallet Memo (optional)
          </label>
          <input
            id="payout-memo"
            maxLength={120}
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="PiDrop earnings payout"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={!canWithdraw || withdrawMutation.isPending}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            {withdrawMutation.isPending ? "Sending A2U Payout..." : "Withdraw to Pi Wallet"}
          </button>
        </div>
      </form>

      {summary.payouts.length > 0 && (
        <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4">
          <h3 className="text-sm font-bold text-slate-800">Recent Payouts</h3>
          <div className="space-y-2">
            {summary.payouts.map((payout) => {
              const needsReconcile = payout.status === "created" || payout.status === "submitted" || payout.status === "pending";
              return (
                <div
                  key={payout.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs sm:flex-row sm:items-center"
                >
                  <div>
                    <span className="font-bold text-slate-900">{payout.amountPi} Pi</span>
                    <span className="ml-2 rounded bg-white px-2 py-0.5 font-semibold text-slate-700">
                      {payout.status}
                    </span>
                    {payout.txid && (
                      <span className="ml-2 font-mono text-slate-500">tx: {payout.txid.slice(0, 12)}...</span>
                    )}
                    {payout.errorMessage && (
                      <p className="mt-1 text-red-700">{payout.errorMessage}</p>
                    )}
                  </div>
                  {needsReconcile && (
                    <button
                      type="button"
                      disabled={reconcileMutation.isPending}
                      onClick={() => reconcileMutation.mutate(payout.id)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Reconcile
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
