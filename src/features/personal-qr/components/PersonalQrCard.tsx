import Link from "next/link";
import { personalPhotoUrl } from "@/features/personal-qr/lib/personalCode";
import type { PersonalCodeLookup } from "@/features/personal-qr/api/lookupPersonalCode";

/**
 * What `/u/<code>` shows (app#510): the citizen's name and photo, or one plain
 * "isn't valid" page.
 *
 * Gestalt: one raised card on the dark page (figure/ground, common region); the
 * photo sits right above the name (proximity), and the name is the only large
 * type (focal point); the way out is a single lime button, the only colour
 * on the card (similarity: the same lime means "go" everywhere in the app).
 *
 * It shows a name and a photo and nothing else: no email, phone, id or events.
 * A stranger who scans a QR learns who it is, not who to find.
 */
export function PersonalQrCard({ lookup }: { lookup: PersonalCodeLookup }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-canvas px-4 py-16 text-white antialiased">
      <section
        aria-labelledby="personal-qr-title"
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-8 text-center shadow-xl"
      >
        {lookup.status === "found" ? (
          <Found name={lookup.name} photo={lookup.photo} />
        ) : lookup.status === "invalid" ? (
          <Message
            title="This code isn't valid"
            body="The QR may be old, or it may have been replaced. Ask the person for their current one."
          />
        ) : (
          <Message
            title="We can't check this code right now"
            body="Please try again in a moment."
          />
        )}
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-bold text-black transition-all hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          Go to FoxPassport
        </Link>
      </section>
    </main>
  );
}

function Found({ name, photo }: { name: string; photo: string | null }) {
  const src = personalPhotoUrl(photo);
  return (
    <>
      {src ? (
        <img
          src={src}
          alt=""
          width={112}
          height={112}
          referrerPolicy="no-referrer"
          className="mx-auto h-28 w-28 rounded-full border border-white/10 object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-surface-raised font-display text-4xl font-bold"
        >
          {name.charAt(0).toUpperCase()}
        </div>
      )}
      <h1
        id="personal-qr-title"
        className="mt-5 font-display text-2xl font-bold leading-tight tracking-tight"
      >
        {name}
      </h1>
      <p className="mt-1 text-sm text-white/60">A FoxPassport citizen</p>
    </>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <>
      <h1
        id="personal-qr-title"
        className="font-display text-2xl font-bold leading-tight tracking-tight"
      >
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-white/60">{body}</p>
    </>
  );
}
