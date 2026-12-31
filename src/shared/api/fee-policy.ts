import api from "@/shared/lib/axios";

/** Mirrors `FEE_SCOPES` in the API's `src/modules/fee-policy/fee-policy.ts`. */
export type FeeScope = "event" | "venue" | "asset" | "service";

export interface FeePolicyVersion {
  id: string;
  version: number;
  mode: "legacy" | "unified";
  percentage: number | null;
  overridesEnabled: boolean;
  overrides: Record<FeeScope, number | null>;
  note: string | null;
  approvalReference: string | null;
  activatedAt: string | null;
  /** Moves with every edit; activating sends back the one that was read. */
  updatedAt: string;
}

export interface FeeParts {
  percentage: number | null;
  processingPercentage: number;
  fixedAmount: number | null;
}

export interface FeePolicyOverview {
  /** `legacy`: the separate fees. `unified`: the one service fee. */
  mode: "legacy" | "unified";
  current: FeePolicyVersion | null;
  draft: FeePolicyVersion | null;
  history: FeePolicyVersion[];
  /** False until the owner has approved the service fee. */
  activationAllowed: boolean;
  comparison: {
    scope: FeeScope;
    label: string;
    now: FeeParts;
    draft: FeeParts | null;
  }[];
}

export interface FeePolicyDraft {
  percentage: number;
  overridesEnabled: boolean;
  overrides: Partial<Record<FeeScope, number | null>>;
  note?: string | null;
}

const BASE = "/admin/platform-fee-configs/policy";

export const fetchFeePolicy = async (): Promise<FeePolicyOverview> =>
  (await api.get(BASE)).data.data;

export const saveFeePolicyDraft = async (draft: FeePolicyDraft) => {
  await api.put(`${BASE}/draft`, draft);
};

export const discardFeePolicyDraft = async () => {
  await api.delete(`${BASE}/draft`);
};

export const activateFeePolicy = async (input: {
  id: string;
  reviewedAt: string;
  approvalReference: string;
}) => {
  await api.post(`${BASE}/draft/activate`, input);
};

export const returnToSeparateFees = async (approvalReference: string) => {
  await api.post(`${BASE}/legacy`, { approvalReference });
};
