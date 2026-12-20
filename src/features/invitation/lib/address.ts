import type {
  InvitationAddress,
  InvitationAddressStatus,
  InvitationStatus,
} from "@/features/invitation/types/invitation.types";

const STATUSES: readonly InvitationAddressStatus[] = [
  "visible",
  "accept",
  "sign_in",
  "link_account",
  "unavailable",
];

export type AddressState =
  | { status: "visible"; address: string }
  | { status: Exclude<InvitationAddressStatus, "visible">; address: null };

/**
 * What the page does about the address. The API decides (api#840); an API that
 * doesn't send `addressStatus` yet sends the address with the yes. A status
 * this version doesn't know shows nothing.
 */
export function addressState(
  invitation: InvitationAddress & { status?: InvitationStatus },
): AddressState {
  const { address, addressStatus } = invitation;
  const going = !invitation.status || invitation.status === "accepted";
  const status = addressStatus ?? (going ? "visible" : "accept");
  if (status === "visible") {
    return address && going
      ? { status, address }
      : { status: "unavailable", address: null };
  }
  return {
    status: STATUSES.includes(status) ? status : "unavailable",
    address: null,
  };
}

/** A map search. Opened only when the guest taps it. */
export function mapsLink(...parts: (string | null | undefined)[]): string {
  const query = parts.filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
