// What the door team reads when a check-in or the guest list fails. The API's
// own text for a refusal ("Unauthorized — you are not the host of this event")
// is written for developers, so a refusal always gets ours instead.

interface HttpError {
  response?: { status?: number; data?: { message?: unknown } };
}

function statusOf(err: unknown): number | undefined {
  return (err as HttpError | null)?.response?.status;
}

function apiMessage(err: unknown): string | undefined {
  const msg = (err as HttpError | null)?.response?.data?.message;
  return typeof msg === "string" && msg.trim() ? msg : undefined;
}

export const NOT_ALLOWED_TO_CHECK_IN =
  "You can't check guests in for this event. Ask the event's host to add you.";

const SOMETHING_WENT_WRONG = "Something went wrong. Try again.";

/** Why a guest's code was not accepted. */
export function guestCheckInMessage(err: unknown): string {
  switch (statusOf(err)) {
    case 403:
      return NOT_ALLOWED_TO_CHECK_IN;
    case 404:
      return "We don't recognise that code. Check it and try again.";
    case 409: {
      // The API's 409s are already plain: cancelled, not paid, too early, over.
      const msg = apiMessage(err);
      if (!msg || /already checked in/i.test(msg)) {
        return "This guest is already checked in.";
      }
      return msg;
    }
    default:
      return SOMETHING_WENT_WRONG;
  }
}

/** Why a booking's guest list couldn't be shown to the door team. */
export function guestListLoadMessage(err: unknown): string {
  const status = statusOf(err);
  // The API answers "not found" to anyone who may not see the booking.
  if (status === 403 || status === 404) {
    return "You can't see this booking's guests.";
  }
  return "We couldn't load the guest list.";
}
