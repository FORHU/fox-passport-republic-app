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

/**
 * Where the event is. Nothing for a Venue (`null`) or an API that doesn't send
 * `event.place` yet. Whether the address shows is the API's decision alone:
 * the keys are missing when it doesn't. Never printed: the booking page's "Save as
 * PDF" would otherwise keep the address for good (decision D5).
 */
export function EventPlaceCard({
  place,
  status,
}: {
  place: EventPlace | null | undefined;
  status: string;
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
            className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-accent underline-offset-4 hover:underline"
          >
            Open in Maps
          </a>
          <p className="text-xs text-text-muted">
            This address is private. Please don&apos;t share it.
          </p>
        </>
      ) : (
        status === "pending" && (
          <p className="mt-2 text-sm text-text-muted">
            The exact address shows here once the booking is confirmed.
          </p>
        )
      )}
    </section>
  );
}
