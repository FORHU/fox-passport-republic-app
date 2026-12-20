import { mapsLink, type AddressState } from "@/features/invitation/lib/address";

/** What the guest can do to see the address. Left out: nothing to press here. */
export interface AddressActions {
  onSignIn?: () => void;
  onLink?: () => void;
  linking?: boolean;
}

const NOTE = "mt-0.5 block text-xs font-normal text-white/55";
const ACTION =
  "mt-1 inline-flex min-h-11 items-center text-[13px] font-bold text-accent underline-offset-4 hover:underline disabled:opacity-60";

/**
 * A private Place's address on an invitation, or the one step that shows it
 * (api#840). The words stay under "Where", and the step is right beside them.
 */
export function InvitationAddress({
  state,
  placeName,
  onSignIn,
  onLink,
  linking = false,
}: { state: AddressState; placeName?: string | null } & AddressActions) {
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
    case "link_account":
      return (
        <>
          <span className={NOTE}>
            The exact address is private. Link this invitation to your account
            to see it.
          </span>
          {onLink && (
            <button
              type="button"
              onClick={onLink}
              disabled={linking}
              className={ACTION}
            >
              {linking ? "Linking…" : "Link to my account"}
            </button>
          )}
        </>
      );
    case "unavailable":
      return null;
  }
}
