import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { useAuthStore } from "@/shared/auth/useAuthStore";

export interface WaitlistStatus {
  isOnWaitlist: boolean;
  position: number | null;
  entryId: string | null;
  totalWaiting: number;
}

export interface WaitlistMembership {
  id: string;
  templateId: string;
  createdAt: string;
  template: {
    id: string;
    name: string;
    description: string | null;
    category: string | null;
    targetCity: string | null;
    targetState: string | null;
    targetCountry: string | null;
    images: Array<{ id: string; url: string; name: string; type: string }>;
    place: {
      id: string;
      name: string;
      city: string | null;
      state: string | null;
      country: string | null;
      archivedAt: string | null;
    } | null;
  };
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

export function useMyWaitlist(enabled = true) {
  const userId = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : null));
  return useQuery<WaitlistMembership[]>({
    queryKey: ["waitlist", "me", userId],
    queryFn: async () => {
      const { data } = await api.get<{ data: WaitlistMembership[] }>(
        "/waitlist/me",
      );
      return data.data;
    },
    enabled: !!userId && enabled,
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
      Promise.all([
        qc.invalidateQueries({ queryKey: ["waitlist", templateId] }),
        qc.invalidateQueries({ queryKey: ["waitlist", "me"] }),
      ]),
  });
}
