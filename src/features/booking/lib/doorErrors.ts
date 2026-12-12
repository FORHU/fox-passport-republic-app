// What the door team reads when a check-in fails. The API's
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

/** Why a scanned person was not checked in. */
export function personCheckInMessage(err: unknown): string {
  switch (statusOf(err)) {
    case 403:
      return NOT_ALLOWED_TO_CHECK_IN;
    case 404:
      // One 404 for a code that isn't theirs, and one for "not on an event
      // here today"; the API's text for both is plain.
      return apiMessage(err) ?? "This person isn't on an event here today.";
    case 409: {
      // The API's 409s are already plain: cancelled, not paid, too early, over.
      const msg = apiMessage(err);
      if (!msg || /already checked in/i.test(msg)) {
        return "This person is already checked in.";
      }
      return msg;
    }
    default:
      return SOMETHING_WENT_WRONG;
  }
}
