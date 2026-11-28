import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
import { useAuthStore } from "../stores/useAuthStore";
import { useToastStore } from "../stores/useToastStore";
import { CreatorPayoutItem, PayoutSummaryResponse } from "../types/domain";

export function usePayoutSummary() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["payouts-summary", token],
    enabled: Boolean(token),
    queryFn: () => apiRequest<PayoutSummaryResponse>("/api/v1/payouts/summary"),
  });
}

export function useWithdrawPayout() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  return useMutation({
    mutationFn: (payload: { amountPi: number; memo?: string; idempotencyKey: string }) =>
      apiRequest<CreatorPayoutItem>("/api/v1/payouts/withdraw", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (payout) => {
      queryClient.invalidateQueries({ queryKey: ["payouts-summary"] });
      pushToast({
        tone: "success",
        title: "Creator payout sent",
        description: `${payout.amountPi} Pi submitted to your Pi Wallet (${payout.txid || payout.status}).`,
      });
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ["payouts-summary"] });
      pushToast({
        tone: "error",
        title: "Payout could not complete",
        description: error.message,
      });
    },
  });
}

export function useReconcilePayout() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  return useMutation({
    mutationFn: (payoutId: number) =>
      apiRequest<CreatorPayoutItem>(`/api/v1/payouts/${payoutId}/reconcile`, {
        method: "POST",
      }),
    onSuccess: (payout) => {
      queryClient.invalidateQueries({ queryKey: ["payouts-summary"] });
      pushToast({
        tone: "info",
        title: `Payout reconciled (${payout.status})`,
        description: payout.txid ? `Blockchain txid: ${payout.txid}` : payout.errorMessage || undefined,
      });
    },
    onError: (error: Error) => {
      pushToast({
        tone: "error",
        title: "Reconciliation failed",
        description: error.message,
      });
    },
  });
}
