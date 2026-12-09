"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import {
  packageStandingFromTemplate,
  type PackageStanding,
} from "@/shared/lib/packageStanding";

export const packageStatusKey = (id: string) => ["package-status", id];

export interface PackageStatus {
  id: string;
  name: string;
  standing: PackageStanding;
}

/**
 * One of the Event Foxer's packages with each Supplier's answer, read fresh
 * from `GET /event-templates/:id` (the list may lag its 120 s cache). Calls
 * the API through shared axios: the dashboard feature may not import the
 * event feature (tools/validate-architecture.mjs).
 */
export function usePackageStatus(id: string) {
  return useQuery({
    queryKey: packageStatusKey(id),
    queryFn: async (): Promise<PackageStatus> => {
      const res = await api.get(`/event-templates/${id}`);
      const template = res.data?.template ?? res.data?.data ?? res.data;
      const standing = packageStandingFromTemplate(template);
      if (!standing) throw new Error("Package response is bad");
      return {
        id,
        name:
          typeof template?.name === "string" && template.name.trim()
            ? template.name.trim()
            : "Untitled",
        standing,
      };
    },
  });
}

/**
 * Sends a package for review (`POST /event-templates/:id/submit`). The API
 * refuses with 409 SUPPLIERS_NOT_READY until every required Supplier
 * accepted, naming who is still missing; the caller shows that message.
 */
export function useSendPackageForReview(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.post(`/event-templates/${id}/submit`);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: packageStatusKey(id) });
      queryClient.invalidateQueries({ queryKey: ["host-data", "events"] });
    },
  });
}
