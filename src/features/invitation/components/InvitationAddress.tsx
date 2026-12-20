import { mapsLink, type AddressState } from "@/features/invitation/lib/address";
import type { AccountLink } from "@/features/invitation/types/invitation.types";

/** What the guest can do to see the address. Left out: nothing to press here. */
export interface AddressActions {
  onSignIn?: () => void;
  onLink?: () => void;
  linking?: boolean;
}

/** What stands between this account and the invitation, and its button. */
export const LINK_STEP: Record<
  Exclude<AccountLink, "linked">,
  { title: string; note: string; action: string | null }
> = {
  available: {
    title: "Link this invitation to your account",
    note: "Link this invitation to your account to see it.",
    action: "Link to my account",
  },
  needs_approval: {
    title: "Ask the host to approve your account",
    note: "This invitation was sent to a different email, so the host has to approve your account first.",
    action: "Ask the host",
  },
  pending: {
    title: "Waiting for the host",
    note: "We asked the host to approve your account. The rest shows here once they do.",
    action: null,
  },
  declined: {
    title: "The host didn't approve this account",
    note: "Sign in with the email that was invited, or ask the host for a new invitation.",
    action: null,
  },
};

/** An API older than api#840 sends no `accountLink`: linking is all there is. */
export const linkStep = (link: AccountLink | null | undefined) =>
  LINK_STEP[
    link && link !== "linked" && link in LINK_STEP ? link : "available"
  ];

const NOTE = "mt-0.5 block text-xs font-normal text-white/55";
const ACTION =
  "mt-1 inline-flex min-h-11 items-center text-[13px] font-bold text-accent underline-offset-4 hover:underline disabled:opacity-60";

/**
 * A private Place's address on an invitation, or the one step that shows it
 * (api#840). The words stay under "Where", and the step is right beside them.
 */
export function InvitationAddress({
  state,
  accountLink,
  placeName,
  onSignIn,
  onLink,
  linking = false,
}: {
  state: AddressState;
  accountLink?: AccountLink | null;
  placeName?: string | null;
} & AddressActions) {
  switch (state.status) {
    case "visible":
      return (
        <>
          <span className="mt-0.5 block font-normal text-white/85">
            {state.address}
          </span>
          <a
            href={mapsLink(placeName, state.address)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-block text-[13px] font-bold text-accent"
          >
            Open in Maps
          </a>
        </>
      );
    case "accept":
      return <span className={NOTE}>Exact address once you say yes</span>;
    case "sign_in":
      return (
        <>
          <span className={NOTE}>
            The exact address is private. Sign in with the account that holds
            this invitation to see it.
          </span>
          {onSignIn && (
            <button type="button" onClick={onSignIn} className={ACTION}>
              Sign in to see the address
            </button>
          )}
        </>
      );
    case "link_account": {
      const step = linkStep(accountLink);
      // No button here: the panel beside the ticket explains who has to
      // approve, so the ticket doesn't say it a second time.
      const brief = !onLink && step !== LINK_STEP.available;
      return (
        <>
          <span className={NOTE}>
            The exact address is private.
            {!brief && step === LINK_STEP.declined && ` ${step.title}.`}
            {!brief && ` ${step.note}`}
          </span>
          {onLink && step.action && (
            <button
              type="button"
              onClick={onLink}
              disabled={linking}
              className={ACTION}
            >
              {linking ? "Sending…" : step.action}
            </button>
          )}
        </>
      );
    }
    case "unavailable":
      return null;
  }
}
