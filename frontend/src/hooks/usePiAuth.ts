import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "../services/apiClient";
import { authenticateWithPiSdk } from "../services/piSdk";
import { useAuthStore } from "../stores/useAuthStore";
import { useToastStore } from "../stores/useToastStore";
import { PioneerUser } from "../types/domain";
import { PiIncompletePayment } from "../types/pi";

interface AuthResponse {
  token: string;
  user: PioneerUser;
}

export function usePiAuth() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);
  const clearSession = useAuthStore((s) => s.clearSession);
  const pushToast = useToastStore((s) => s.pushToast);

  const handleIncompletePayment = (payment: PiIncompletePayment) => {
    const txid = payment.transaction?.txid;
    if (!txid) return;
    void apiRequest("/api/v1/payments/complete", {
      method: "POST",
      body: JSON.stringify({ paymentId: payment.identifier, txid }),
    }).catch((err: Error) => {
      pushToast({
        tone: "info",
        title: "Pending Pi payment found",
        description: err.message,
      });
    });
  };

  const signInMutation = useMutation({
    mutationFn: async () => {
      const piAuth = await authenticateWithPiSdk(handleIncompletePayment);
      return apiRequest<AuthResponse>("/api/v1/auth/pi", {
        method: "POST",
        body: JSON.stringify({ accessToken: piAuth.accessToken }),
      });
    },
    onSuccess: (data) => {
      setSession(data.token, data.user);
      queryClient.invalidateQueries({ queryKey: ["drops"] });
      queryClient.invalidateQueries({ queryKey: ["library"] });
      pushToast({
        tone: "success",
        title: `Welcome, @${data.user.username}`,
        description: "Signed in with Pi Network.",
      });
    },
    onError: (error: Error) => {
      pushToast({
        tone: "error",
        title: "Pi sign-in failed",
        description: error.message,
      });
    },
  });

  const signOut = () => {
    clearSession();
    queryClient.invalidateQueries({ queryKey: ["drops"] });
    queryClient.invalidateQueries({ queryKey: ["library"] });
    pushToast({
      tone: "info",
      title: "Signed out",
      description: "Your PiDrop session has been cleared.",
    });
  };

  return {
    signIn: signInMutation.mutate,
    isSigningIn: signInMutation.isPending,
    signOut,
  };
}
