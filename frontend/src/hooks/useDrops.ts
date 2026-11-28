import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, downloadProtectedFile } from "../services/apiClient";
import { useAuthStore } from "../stores/useAuthStore";
import { useToastStore } from "../stores/useToastStore";
import { CreateDropPayload, DigitalDrop, TipLeaderboardEntry } from "../types/domain";

interface DropsListResponse {
  categories: string[];
  items: DigitalDrop[];
}

export function useDrops(category: string, searchQuery: string) {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  return useQuery({
    queryKey: ["drops", category, searchQuery, userId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (category && category !== "All") params.set("category", category);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      const query = params.toString();
      return apiRequest<DropsListResponse>(`/api/v1/drops${query ? `?${query}` : ""}`);
    },
  });
}

export function useLibraryDrops() {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ["library", token],
    enabled: Boolean(token),
    queryFn: () => apiRequest<{ items: DigitalDrop[] }>("/api/v1/drops/library/me"),
  });
}

export function useTipLeaderboard() {
  return useQuery({
    queryKey: ["tips-leaderboard"],
    queryFn: () => apiRequest<{ items: TipLeaderboardEntry[] }>("/api/v1/payments/tips/leaderboard"),
  });
}

export function useCreateDrop(onCreated?: () => void) {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.pushToast);

  return useMutation({
    mutationFn: (payload: CreateDropPayload) =>
      apiRequest<DigitalDrop>("/api/v1/drops", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["drops"] });
      queryClient.invalidateQueries({ queryKey: ["library"] });
      pushToast({
        tone: "success",
        title: "Digital drop published",
        description: `"${created.title}" is now live in the PiDrop catalog.`,
      });
      onCreated?.();
    },
    onError: (error: Error) => {
      pushToast({
        tone: "error",
        title: "Unable to publish drop",
        description: error.message,
      });
    },
  });
}

export function useDownloadDrop() {
  const pushToast = useToastStore((s) => s.pushToast);

  return useMutation({
    mutationFn: ({ dropId, fileName }: { dropId: number; fileName: string }) =>
      downloadProtectedFile(`/api/v1/drops/${dropId}/download`, fileName),
    onSuccess: (_data, variables) => {
      pushToast({
        tone: "success",
        title: "Download ready",
        description: `Downloaded ${variables.fileName}`,
      });
    },
    onError: (error: Error) => {
      pushToast({
        tone: "error",
        title: "Download failed",
        description: error.message,
      });
    },
  });
}
