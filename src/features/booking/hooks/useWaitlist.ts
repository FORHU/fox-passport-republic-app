import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { useAuthStore } from "@/shared/auth/useAuthStore";

export interface WaitlistStatus {
  isOnWaitlist: boolean;
  position: number | null;
  entryId: string | null;
  totalWaiting: number;
}

export function useWaitlistStatus(templateId: string) {
  const userId = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : null));
  return useQuery<WaitlistStatus>({
    queryKey: ["waitlist", templateId, userId],
    queryFn: async () => {
      const { data } = await api.get<{ data: WaitlistStatus }>("/waitlist", {
        params: { templateId },
      });
      return data.data;
    },
    enabled: !!templateId && !!userId,
    retry: false,
  });
}

export function useWaitlistChange(templateId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entryId: string | null) =>
      entryId
        ? api.delete(`/waitlist/${encodeURIComponent(entryId)}`)
        : api.post("/waitlist", { templateId }),
    // Keep the button locked until the server confirms the new membership.
    onSettled: () =>
      qc.invalidateQueries({ queryKey: ["waitlist", templateId] }),
  });
}
