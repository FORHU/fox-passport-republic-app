/**
 * The private Place a booking's event is at, as the API sends it to this viewer
 * (api#840): name and city for everyone, the rest only while they may see it.
 */
export interface EventPlace {
  type: "place";
  id: string;
  name: string;
  city: string;
  state: string | null;
  country: string;
  addressLine?: string;
  lat?: number;
  lng?: number;
  notes?: string | null;
}

/** Why the address isn't here, in words for whoever is reading. */
function whyHidden(status: string, endAt: string | null | undefined) {
  if (status === "pending")
    return "The exact address shows here once the booking is confirmed.";
  if (status === "cancelled")
    return "This booking was cancelled, so its private address isn't shown.";
  if (status === "completed" || (endAt && new Date(endAt) <= new Date()))
    return "This event is over, so its private address is no longer shown.";
  return "The exact address is private. Only the people taking part see it.";
}

/**
 * Where the event is. Nothing for a Venue (`null`) or an API that doesn't send
 * `event.place` yet. Whether the address shows is the API's decision alone:
 * the keys are missing when it doesn't. Never printed: the booking page's "Save as
 * PDF" would otherwise keep the address for good (decision D5).
 */
export function EventPlaceCard({
  place,
  status,
  endAt,
}: {
  place: EventPlace | null | undefined;
  status: string;
  endAt?: string | null;
}) {
  if (!place) return null;
  const { addressLine, lat, lng, notes } = place;
  const area = [place.city, place.state].filter(Boolean).join(", ");
  const spot =
    Number.isFinite(lat) && Number.isFinite(lng)
      ? `${lat},${lng}`
      : [addressLine, area].filter(Boolean).join(", ");

  return (
    <section
      aria-label="Where it is"
      className="glass-panel mt-6 rounded-3xl p-4 sm:p-8 print:hidden"
    >
      <h2 className="mb-1 text-xs uppercase tracking-wider text-text-muted">
        Where
      </h2>
      <p className="text-lg font-semibold text-white">{place.name}</p>
      {addressLine && <p className="mt-1 text-white/85">{addressLine}</p>}
      <p className="text-sm text-text-muted">{area}</p>
      {addressLine ? (
        <>
          {notes && (
            <p className="mt-3 whitespace-pre-line text-sm text-white/75">
              {notes}
            </p>
          )}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-5 text-sm font-bold text-white hover:bg-white/5 sm:w-auto"
          >
            <span aria-hidden className="material-symbols-outlined text-[18px]">
              directions
            </span>
            Open in Maps
          </a>
          <p className="mt-3 text-xs text-text-muted">
            This address is private. Please don&apos;t share it.
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-text-muted">
          {whyHidden(status, endAt)}
        </p>
      )}
    </section>
  );
}
