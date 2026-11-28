import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
import { isPiNetEnvironment, startPiSdkPayment } from "../services/piSdk";
import { useToastStore } from "../stores/useToastStore";
import { PaymentIntentResponse } from "../types/domain";

interface PayForDropInput {
  kind: "drop";
  dropId: number;
}

interface TipCreatorInput {
  kind: "tip";
  recipientUsername: string;
  amountPi: number;
  note?: string;
}

type PaymentInput = PayForDropInput | TipCreatorInput;

export function usePiPayment(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  return useMutation({
    mutationFn: async (input: PaymentInput) => {
      if (isPiNetEnvironment()) {
        throw new Error(
          `Pi Payments are unsupported inside PiNet (*.pinet.com). Open ${window.location.origin} directly inside Pi Browser to pay with Pi.`
        );
      }

      const intent = await apiRequest<PaymentIntentResponse>("/api/v1/payments/intent", {
        method: "POST",
        body: JSON.stringify(input),
      });

      await new Promise<void>((resolve, reject) => {
        void startPiSdkPayment(
          {
            amount: intent.amountPi,
            memo: intent.memo,
            metadata: intent.metadata,
          },
          {
            onReadyForServerApproval: (paymentId) => {
              void apiRequest("/api/v1/payments/approve", {
                method: "POST",
                body: JSON.stringify({
                  paymentId,
                  intentReference: intent.intentReference,
                }),
              }).catch((err: Error) => {
                reject(err);
              });
            },
            onReadyForServerCompletion: (paymentId, txid) => {
              void apiRequest("/api/v1/payments/complete", {
                method: "POST",
                body: JSON.stringify({ paymentId, txid }),
              })
                .then(() => resolve())
                .catch((err: Error) => reject(err));
            },
            onCancel: (paymentId) => {
              void apiRequest("/api/v1/payments/cancel", {
                method: "POST",
                body: JSON.stringify({ paymentId, intentReference: intent.intentReference }),
              }).finally(() => {
                reject(new Error("Payment was cancelled in Pi Wallet."));
              });
            },
            onError: (error) => {
              reject(error);
            },
          }
        ).catch((err) => {
          reject(err instanceof Error ? err : new Error("Failed to launch Pi Payment."));
        });
      });

      return input;
    },
    onSuccess: (input) => {
      queryClient.invalidateQueries({ queryKey: ["drops"] });
      queryClient.invalidateQueries({ queryKey: ["library"] });
      queryClient.invalidateQueries({ queryKey: ["tips-leaderboard"] });
      pushToast({
        tone: "success",
        title: input.kind === "drop" ? "Drop unlocked" : "Tip sent",
        description:
          input.kind === "drop"
            ? "Your payment completed and your download is unlocked."
            : `Sent ${input.amountPi} Pi tip to @${input.recipientUsername}.`,
      });
      onSuccessCallback?.();
    },
    onError: (error: Error) => {
      pushToast({
        tone: "error",
        title: "Payment not completed",
        description: error.message,
      });
    },
  });
}
