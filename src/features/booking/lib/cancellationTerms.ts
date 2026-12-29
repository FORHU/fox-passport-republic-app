/**
 * The cancellation policy the API keeps with a booking when its payment
 * starts (api#710). A later cancellation is refunded by these rules, so
 * checkout shows them rather than the listing's current policy.
 */
export interface AgreedPolicy {
  name: string | null;
  rules: { hoursBeforeEvent: number; refundPercent: number }[];
}

/** The booking's agreed policy, or null when the API sent none. */
export function agreedPolicyOf(booking: unknown): AgreedPolicy | null {
  const snapshot = (
    booking as { cancellationPolicySnapshot?: unknown } | null | undefined
  )?.cancellationPolicySnapshot as Partial<AgreedPolicy> | null | undefined;
  if (!snapshot || !Array.isArray(snapshot.rules)) return null;
  return { name: snapshot.name ?? null, rules: snapshot.rules };
}

const refundText = (percent: number) =>
  percent >= 100
    ? "Full refund"
    : percent <= 0
      ? "No refund"
      : `${percent}% refund`;

const hoursText = (hours: number) =>
  `${hours} ${hours === 1 ? "hour" : "hours"}`;

/** What the policy gives back, one line a rule, as the API works it out. */
export function cancellationLines(policy: AgreedPolicy): string[] {
  // No rules: the API refunds in full until the start.
  if (policy.rules.length === 0) {
    return ["Full refund if you cancel before the start."];
  }
  const rules = [...policy.rules].sort(
    (a, b) => b.hoursBeforeEvent - a.hoursBeforeEvent,
  );
  const lines = rules.map((rule) =>
    rule.hoursBeforeEvent <= 0
      ? `${refundText(rule.refundPercent)} if you cancel any later, before the start.`
      : `${refundText(rule.refundPercent)} if you cancel at least ${hoursText(rule.hoursBeforeEvent)} before the start.`,
  );
  const last = rules[rules.length - 1];
  if (last.hoursBeforeEvent > 0 && last.refundPercent > 0) {
    lines.push("No refund if you cancel later than that.");
  }
  // A single rule from the start has nothing "later" to compare with.
  if (rules.length === 1 && last.hoursBeforeEvent <= 0) {
    return [
      `${refundText(last.refundPercent)} if you cancel before the start.`,
    ];
  }
  return lines;
}
