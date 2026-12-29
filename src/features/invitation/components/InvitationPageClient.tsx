"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { PassportReveal, type RevealStage } from "./PassportReveal";
import { InvitationTicket } from "./InvitationTicket";
import { InvitationAddress, linkStep } from "./InvitationAddress";
import {
  useInvitation,
  useLinkInvitation,
  useRespondToInvitation,
} from "@/features/invitation/hooks/useInvitation";
import {
  closedAddress,
  closedDoorTeam,
  invitationProblem,
} from "@/features/invitation/api/invitations";
import { addressState } from "@/features/invitation/lib/address";
import { whenWatched } from "@/features/invitation/lib/invitation";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { signInThen } from "@/shared/auth/returnTo";
import { SignUpPanel } from "./SignUpPanel";
import { DoorTeamSection } from "@/shared/components/door-team/DoorTeamSection";
import type {
  Invitation,
  InvitationAnswer,
} from "@/features/invitation/types/invitation.types";

/**
 * The page a guest's invitation link opens (app#456), built to the design
 * canvas (2026-12-04): screen 1, the passport cover; screen 2, after "I'm going",
 * in a new-guest version (get the app, sign up with the invited email) and
 * an "already on FoxPassport" version (your pass is ready). Public: a guest
 * may have no account. With the app installed the link opens the app instead
 * (app links, mobile#569); this page is for phones without it and computers.
 *
 * Gestalt: one hero per screen (figure/ground: the cover, then the
 * ticket); one lime action per screen (focal point); a top-down line from
 * who invited you to what's next (continuity); each step in its own row or
 * card (common region); "Coming soon" store buttons dashed and dim so they
 * don't compete (similarity).
 */

/** Opens the FoxPassport app on this invitation, once the app handles it (mobile#569). */
const appLink = (token: string) =>
  `foxpassport://app/invite/${encodeURIComponent(token)}`;

/** The stores' listings aren't live yet (decided 2026-12-04: "Coming soon"). */
const comingSoon = () =>
  toast("FoxPassport is coming soon to the App Store and Google Play.");

const PAGE_BACKGROUND =
  "radial-gradient(circle at 15% 50%, rgba(92,98,214,0.15) 0%, transparent 40%), radial-gradient(circle at 85% 30%, rgba(92,98,214,0.1) 0%, transparent 40%), radial-gradient(circle at 50% 0%, rgba(196,232,90,0.05) 0%, transparent 50%), var(--canvas)";

export function InvitationPageClient({
  token,
  presetAnswer,
}: {
  token: string;
  /** The email button's choice, sent when the guest taps the seal. */
  presetAnswer: InvitationAnswer | null;
}) {
  const { data, isLoading, error } = useInvitation(token);
  const wide = data?.status === "accepted";

  return (
    <main
      className="w-full flex-1 min-h-screen overflow-x-clip px-4 pb-24 pt-5 text-white"
      // The Creator Studio's background: purple at the sides, lime at the top.
      style={{ background: PAGE_BACKGROUND }}
    >
      <div
        className={`mx-auto w-full ${wide ? "max-w-[420px] md:max-w-5xl" : "max-w-[420px]"}`}
      >
        <AppBanner />
        {isLoading ? (
          <LoadingState />
        ) : !data || (error && invitationProblem(error) !== "unknown") ? (
          <ProblemState token={token} error={error} />
        ) : data.eventCancelled ? (
          <Notice
            title={`${data.hostFirstName ?? "The host"} cancelled this event`}
            body="There's nothing you need to do. Your invitation no longer applies."
          />
        ) : (
          <InvitationView
            token={token}
            // A read that failed can't say the address is still theirs to see
            // (api#840): it comes back with the next one that works.
            invitation={
              error
                ? { ...data, address: null, addressStatus: "unavailable" }
                : data
            }
            presetAnswer={presetAnswer}
          />
        )}
      </div>
    </main>
  );
}

/**
 * Links an accepted invitation to the signed-in account, or asks the host when
 * another email was invited. Says why when the API does neither: the account
 * may be unverified, or on the guest list already.
 */
function useLinkToAccount(token: string) {
  const link = useLinkInvitation(token);
  return {
    linking: link.isPending,
    onLink: () =>
      link.mutate(undefined, {
        onSuccess: (invitation) => {
          if (invitation?.hasAccount) {
            toast.success("This invitation is in your account now.");
          } else if (invitation?.accountLink === "pending") {
            toast.success("We asked the host to approve your account.");
          } else {
            toast.error(
              "This invitation can't be linked to this account. Check that the account's email is verified, or sign in with another one.",
            );
          }
        },
        onError: (e) =>
          toast.error(
            invitationProblem(e) === "unknown"
              ? "Couldn't link the invitation. Try again."
              : "This invitation can't be linked to this account.",
          ),
      }),
  };
}

/** The sign-in popup, coming back to this invitation afterwards. */
const signInHere = (token: string) => () =>
  signInThen(`/invite/${encodeURIComponent(token)}`);

function InvitationView({
  token,
  invitation,
  presetAnswer,
}: {
  token: string;
  invitation: Invitation;
  presetAnswer: InvitationAnswer | null;
}) {
  const respond = useRespondToInvitation(token);
  const host = invitation.hostFirstName ?? "The host";
  const status = invitation.status;
  // The email's button already chose (`?answer=`): the envelope plays by
  // itself, and the answer goes out when it's open and the page is really
  // being looked at (`whenWatched`), so a link scanner can't answer for them.
  // If sending it fails, the preset is dropped so the guest gets the buttons
  // back instead of a "Sending…" that never ends.
  const [presetFailed, setPresetFailed] = React.useState(false);
  const preset = status === "pending" && !presetFailed ? presetAnswer : null;
  // A yes just given: the ticket shakes as the stamp lands, confetti flies.
  const [celebrate, setCelebrate] = React.useState(false);
  const [fromEmail, setFromEmail] = React.useState(false);
  const stopWatching = React.useRef<() => void>(() => {});
  React.useEffect(() => () => stopWatching.current(), []);

  const answer = async (value: InvitationAnswer, viaEmail = false) => {
    try {
      await respond.mutateAsync(value);
      setCelebrate(value === "accepted");
      setFromEmail(viaEmail);
    } catch (e) {
      if (viaEmail) setPresetFailed(true);
      const problem = invitationProblem(e);
      toast.error(
        problem === "closed"
          ? "This event has started, so it can't be answered any more."
          : problem === "not_found"
            ? "This invitation link doesn't work any more."
            : "Couldn't send your answer. Try again.",
      );
    }
  };

  const change = (
    <button
      type="button"
      disabled={respond.isPending}
      onClick={() =>
        void answer(status === "accepted" ? "declined" : "accepted")
      }
      className="h-11 text-sm font-semibold text-white/60 underline underline-offset-4 hover:text-white disabled:opacity-60"
    >
      {status === "accepted"
        ? "Can't make it after all?"
        : "Changed your mind? I'm going"}
    </button>
  );

  if (status === "accepted") {
    return (
      <GoingView
        token={token}
        invitation={invitation}
        host={host}
        change={change}
        celebrate={celebrate}
        fromEmail={fromEmail}
      />
    );
  }

  if (status === "declined") {
    return (
      <div className="mt-8">
        <h1 className="text-center font-display text-3xl font-bold">
          We let {host} know
        </h1>
        <p className="mt-2 text-center text-[15px] text-white/70">
          Thanks for answering, {invitation.guestFirstName}.
        </p>
        <div className="mt-6">
          <InvitationTicket invitation={invitation} stamp="notGoing" />
        </div>
        <div className="mt-4 text-center">{change}</div>
        <DoorTeamSection team={invitation.doorTeam} className="mt-6" />
      </div>
    );
  }

  return (
    <>
      <header className="mt-8 flex flex-col items-center text-center">
        <HostAvatar name={host} photoUrl={invitation.hostPhotoUrl} size="lg" />
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.25em] text-accent">
          You&apos;re invited
        </p>
        <h1 className="mt-2 font-display text-[32px] font-bold leading-tight">
          {host} invited you
        </h1>
      </header>

      <div className="mt-6">
        <PassportReveal
          startOpen={false}
          autoPlay={!!preset}
          hostFirstName={invitation.hostFirstName}
          addressedTo={invitation.guestFirstName}
          onOpened={
            preset
              ? () => {
                  stopWatching.current = whenWatched(
                    () => void answer(preset, true),
                  );
                }
              : undefined
          }
        >
          {(stage) => (
            <InvitationTicket
              invitation={invitation}
              stage={stage}
              stamp={null}
            >
              {respond.isPending || preset ? (
                <p className="text-[15px] text-white/75" role="status">
                  Sending your answer…
                </p>
              ) : (
                <div>
                  <p className="text-[15px] text-white/75">
                    Hi {invitation.guestFirstName}, are you coming?
                  </p>
                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => void answer("accepted")}
                      className="h-[52px] rounded-xl bg-accent text-base font-extrabold text-accent-foreground"
                    >
                      I&apos;m going
                    </button>
                    <button
                      type="button"
                      onClick={() => void answer("declined")}
                      className="h-11 text-[15px] font-semibold text-white/70 underline underline-offset-4"
                    >
                      Can&apos;t make it
                    </button>
                  </div>
                </div>
              )}
            </InvitationTicket>
          )}
        </PassportReveal>
      </div>

      <DoorTeamSection team={invitation.doorTeam} className="mt-6" />

      {preset && (
        <p className="mt-10 border-t border-white/10 pt-4 text-center text-[13px] leading-relaxed text-white/55">
          You chose{" "}
          <strong className="text-white">
            {preset === "accepted" ? "I'm going" : "Can't make it"}
          </strong>{" "}
          in the email. We&apos;re sending it to {host}.
        </p>
      )}
    </>
  );
}

/**
 * Screen 2: "You're going". Phone: confirmation, ticket, next steps in a
 * column. Computer: the ticket on the left, what's next on the right.
 */
function GoingView({
  token,
  invitation,
  host,
  change,
  celebrate,
  fromEmail,
}: {
  token: string;
  invitation: Invitation;
  host: string;
  change: React.ReactNode;
  /** A yes just given: confetti and the stamp's shake. */
  celebrate: boolean;
  /** Sent from the email's button, without a tap on this page. */
  fromEmail: boolean;
}) {
  // A new guest's sign-up form is on the page from the start; "later" puts it
  // away. While it's open, a computer keeps it, and its steps, on the right.
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const [later, setLater] = React.useState(false);
  const signingUp = !invitation.hasAccount && !signedIn && !later;
  const address = addressState(invitation);
  const linkable =
    address.status === "link_account" || (signedIn && !invitation.hasAccount);
  const { onLink, linking } = useLinkToAccount(token);
  // Replay the whole opening: the cover again, then the stamp and confetti.
  const [replay, setReplay] = React.useState(0);
  const [replaying, setReplaying] = React.useState(false);
  const confirmation = (
    <div className="text-center">
      <div className="flex flex-col items-center gap-3 md:flex-row md:justify-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0a0a0c"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <h1 className="font-display text-[32px] font-bold leading-tight md:text-5xl">
          You&apos;re going
        </h1>
      </div>
      <p className="mt-2 text-[15px] text-white/70 md:text-[17px]">
        {invitation.hasAccount
          ? `${host} knows. See you there, ${invitation.guestFirstName}.`
          : linkable
            ? invitation.accountLink && invitation.accountLink !== "available"
              ? `${host} knows ${invitation.guestFirstName} is coming.`
              : `One step left, ${invitation.guestFirstName}: link this invitation to your account.`
            : `Sign up, ${invitation.guestFirstName}, and we'll tell ${host} you're coming.`}
      </p>
      {fromEmail && (
        <p className="mt-2 text-[13px] text-white/50">
          Sent from your email&apos;s I&apos;m going. Not you? Change it below.
        </p>
      )}
    </div>
  );

  const ticket = (stage: RevealStage) => (
    <InvitationTicket
      invitation={invitation}
      stage={stage}
      stamp="going"
      celebrate={celebrate || replay > 0}
      // Signing up and linking have their own place beside the ticket.
      onSignIn={signingUp ? undefined : signInHere(token)}
    />
  );

  return (
    // One copy of each part; the grid moves them: a column on a phone; on a
    // computer "You're going" over the ticket on the left, what's next on the
    // right.
    <div className="mt-8 md:grid md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr] md:items-start md:gap-x-16">
      <div className="md:col-start-1 md:row-start-1">{confirmation}</div>
      <div className="mt-6 md:col-start-1 md:row-start-2 md:mt-5">
        {/* Always the wrapper: swapping it out after a replay would mount
            the ticket again and stamp it twice. */}
        <PassportReveal
          key={replay}
          startOpen={replay === 0}
          autoPlay={replay > 0}
          hostFirstName={invitation.hostFirstName}
          addressedTo={invitation.guestFirstName}
          onOpened={() => setReplaying(false)}
        >
          {ticket}
        </PassportReveal>
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            disabled={replaying}
            onClick={() => {
              setReplay((n) => n + 1);
              setReplaying(true);
            }}
            className="flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-[13px] font-bold text-white/70 hover:bg-white/5 disabled:opacity-40"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            Replay
          </button>
        </div>
      </div>
      <div className="mt-6 md:col-start-2 md:row-span-3 md:row-start-1 md:mt-0">
        {invitation.hasAccount ? (
          <PassReady token={token} />
        ) : linkable ? (
          <LinkAccount
            accountLink={invitation.accountLink}
            onLink={onLink}
            linking={linking}
          />
        ) : (
          <NewGuestSteps
            celebrate={celebrate}
            token={token}
            inviteEmail={invitation.inviteEmail}
            signingUp={signingUp}
            canReopen={!signedIn && later}
            onLater={setLater}
          />
        )}
        <DoorTeamSection team={invitation.doorTeam} className="mt-5" />
      </div>
      <div className="mt-5 text-center md:col-start-2 md:row-start-4 md:text-left">
        {change}
      </div>
    </div>
  );
}

/** Already on FoxPassport: no sign-up, the pass is in their app. */
function PassReady({ token }: { token: string }) {
  return (
    <section aria-label="Your pass">
      <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-surface p-5">
        <span
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white"
          aria-hidden="true"
        >
          <QrGlyph />
        </span>
        <div>
          <h2 className="text-base font-extrabold">Your pass is ready</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-white/70">
            You&apos;re already on FoxPassport. Show your QR at the door, then
            collect the stamp.
          </p>
        </div>
      </div>
      <a
        href={appLink(token)}
        className="mt-3 flex h-[52px] items-center justify-center rounded-xl bg-accent text-base font-extrabold text-accent-foreground md:inline-flex md:px-10"
      >
        Open FoxPassport
      </a>
      <p className="mt-3 text-center text-[13px] text-white/55 md:text-left">
        No app on this device?{" "}
        <Link
          href="/user/passport"
          className="font-bold text-white underline-offset-4 hover:underline"
        >
          See your passport on the web
        </Link>
      </p>
    </section>
  );
}

/** Signed in, and said yes, but no account holds the invitation (api#840). */
function LinkAccount({
  accountLink,
  onLink,
  linking,
}: {
  accountLink: Invitation["accountLink"];
  onLink: () => void;
  linking: boolean;
}) {
  const step = linkStep(accountLink);
  const own = step === linkStep("available");
  return (
    <section
      aria-label="Link this invitation"
      className="rounded-2xl border border-white/15 bg-surface p-5"
    >
      <h2 className="font-display text-lg font-bold leading-tight">
        {step.title}
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-white/70">
        {own
          ? "You've already said yes, so there's nothing to answer again. Linking makes it yours, with its QR pass."
          : step.note}
      </p>
      {step.action && (
        <button
          type="button"
          onClick={onLink}
          disabled={linking}
          className="mt-4 h-[52px] w-full rounded-xl bg-accent text-base font-extrabold text-accent-foreground disabled:opacity-60 md:w-auto md:px-10"
        >
          {linking ? "Sending…" : own ? "Link invitation" : step.action}
        </button>
      )}
    </section>
  );
}

const STEPS = [
  {
    title: "Sign up with your invited email",
    body: "This invitation becomes yours, with its QR pass.",
  },
  {
    title: "Get the FoxPassport app",
    body: "Your pass lives in the app.",
  },
  {
    title: "Show your QR at the door",
    body: "Then collect the event's stamp in your passport.",
  },
];

/**
 * New guest. Phone: get the app and sign up there (the app shows the QR).
 * Computer: the app is the main way, signing up on the web the backup.
 */
function NewGuestSteps({
  token,
  inviteEmail,
  celebrate,
  signingUp,
  canReopen,
  onLater,
}: {
  token: string;
  inviteEmail: string | null;
  celebrate: boolean;
  signingUp: boolean;
  canReopen: boolean;
  onLater: (later: boolean) => void;
}) {
  const signUp = () => onLater(false);

  return (
    <section aria-label="Get your pass">
      <p
        className={`font-mono text-[11px] uppercase tracking-[0.2em] text-white/50 ${signingUp ? "md:hidden" : ""}`}
      >
        Next: get your pass
      </p>

      {/* Phone: one column, store buttons in step 1. */}
      <ol className="mt-3 rounded-2xl border border-white/15 bg-surface px-5 md:hidden">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className={`flex gap-3.5 py-4 ${i < 2 ? "border-b border-white/15" : ""}`}
          >
            <StepNumber n={i + 1} current={i === 0} />
            <div className="flex-1">
              <h3 className="text-[15px] font-bold">{s.title}</h3>
              <p className="mt-0.5 text-[13px] leading-relaxed text-white/70">
                {s.body}
              </p>
              {i === 1 && <StoreButtons />}
            </div>
          </li>
        ))}
      </ol>
      {canReopen && (
        <button
          type="button"
          onClick={signUp}
          className="mt-3 flex h-[52px] w-full items-center justify-center rounded-xl bg-accent text-[15px] font-extrabold text-accent-foreground md:hidden"
        >
          Sign up now
        </button>
      )}
      <a
        href={appLink(token)}
        className="mt-3 flex h-[52px] items-center justify-center rounded-xl border border-white/20 text-[15px] font-extrabold md:hidden"
      >
        Already have the app? Open it
      </a>

      {/* Computer, form open: the three steps in one row on top of it, short
          enough that the form still fits the screen. */}
      {signingUp && (
        <ol className="mb-2.5 hidden grid-cols-3 gap-2 md:grid">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              className="flex items-center gap-2 rounded-2xl border border-white/15 bg-surface px-3 py-2"
            >
              <StepNumber n={i + 1} current={i === 0} />
              <span className="text-xs font-bold leading-tight">
                {step.title}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* Computer: three cards, when the form is away. */}
      {!signingUp && (
        <ol className="mt-3 hidden grid-cols-3 gap-3 md:grid">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="rounded-2xl border border-white/15 bg-surface p-4"
            >
              <StepNumber n={i + 1} current={i === 0} />
              <h3 className="mt-3 text-[15px] font-bold">{s.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-white/70">
                {s.body}
              </p>
            </li>
          ))}
        </ol>
      )}
      {signingUp && (
        <SignUpPanel
          token={token}
          inviteEmail={inviteEmail}
          scrollTo={celebrate}
          onLater={() => onLater(true)}
        />
      )}

      <div
        className={`mt-5 hidden items-center gap-5 rounded-2xl border border-white/15 bg-surface p-4 ${signingUp ? "" : "md:flex"}`}
      >
        <span
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/20 text-white/50"
          aria-hidden="true"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="6" y="2" width="12" height="20" rx="2.5" />
            <path d="M11 18h2" />
          </svg>
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-2.5">
            <h3 className="text-[15px] font-extrabold">
              Get the app on your phone
            </h3>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent">
              Coming soon
            </span>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-white/70">
            FoxPassport is coming to the App Store and Google Play. Your pass
            works best there.
          </p>
        </div>
      </div>
      {canReopen && (
        <div className="mt-4 hidden items-center gap-5 md:flex">
          <button
            type="button"
            onClick={signUp}
            className="h-12 rounded-xl border border-white/20 px-6 text-[15px] font-extrabold hover:bg-white/5"
          >
            Sign up on the web
          </button>
          <span className="text-[13px] text-white/55">
            Your pass is in your account on the web too.
          </span>
        </div>
      )}
    </section>
  );
}

function StoreButtons() {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      {["App Store", "Google Play"].map((store) => (
        <button
          key={store}
          type="button"
          onClick={comingSoon}
          aria-label={`${store}, coming soon`}
          className="flex h-12 flex-col items-center justify-center rounded-[10px] border border-dashed border-white/20 text-white/70"
        >
          <span className="text-[13px] font-extrabold text-white">{store}</span>
          <span className="text-[10px] uppercase tracking-wider">
            Coming soon
          </span>
        </button>
      ))}
    </div>
  );
}

function StepNumber({ n, current }: { n: number; current: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${
        current
          ? "bg-accent text-accent-foreground"
          : "border-[1.5px] border-white/25 text-white/70"
      }`}
    >
      {n}
    </span>
  );
}

/** A slim banner: there is an app, without competing with the seal. */
function AppBanner() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-surface px-3 py-2.5">
      {}
      {/* The tile is its own element: light mode inverts the logo image, and
          would turn a background on it black. */}
      <span className="h-9 w-9 shrink-0 rounded-[9px] bg-surface-raised p-1.5">
        <img src="/foxonlylogo.png" alt="" className="h-full w-full" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold">FoxPassport</p>
        <p className="truncate text-xs text-white/55">
          Your invitation and pass, in the app
        </p>
      </div>
      <button
        type="button"
        onClick={comingSoon}
        className="shrink-0 rounded-full border border-white/20 px-3.5 py-2 text-[13px] font-extrabold hover:bg-white/5"
      >
        Get the app
      </button>
    </div>
  );
}

function HostAvatar({
  name,
  photoUrl,
  size = "md",
}: {
  name: string;
  photoUrl: string | null;
  size?: "md" | "lg";
}) {
  const box = size === "lg" ? "h-16 w-16 text-2xl" : "h-12 w-12 text-lg";
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt=""
        className={`${box} shrink-0 rounded-full object-cover ring-4 ring-canvas outline outline-1 outline-[#2a2a31]`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-[#9AA8FF] font-display font-black text-[#111114] ring-4 ring-canvas outline outline-1 outline-[#2a2a31]`}
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

/** A small QR picture: the pass itself lives in the app (api#605). */
function QrGlyph() {
  return (
    <svg width="44" height="44" viewBox="0 0 21 21" shapeRendering="crispEdges">
      <rect width="21" height="21" fill="#fff" />
      <path
        fill="#0a0a0c"
        d="M0 0h7v7H0zM14 0h7v7h-7zM0 14h7v7H0zM9 1h1v2H9zM11 3h2v1h-2zM9 5h2v2H9zM12 8h3v1h-3zM8 9h1v3H8zM10 10h2v2h-2zM14 10h2v1h-2zM17 9h3v2h-3zM9 14h2v1H9zM12 13h1v3h-1zM14 15h3v1h-3zM18 13h2v3h-2zM10 17h3v2h-3zM15 18h2v2h-2zM19 18h2v3h-2z"
      />
      <path fill="#fff" d="M1 1h5v5H1zM15 1h5v5h-5zM1 15h5v5H1z" />
      <path fill="#0a0a0c" d="M2 2h3v3H2zM16 2h3v3h-3zM2 16h3v3H2z" />
    </svg>
  );
}

function LoadingState() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading your invitation"
      className="mt-8 flex flex-col items-center"
    >
      <div className="h-16 w-16 animate-pulse rounded-full bg-white/5" />
      <div className="mt-4 h-8 w-56 animate-pulse rounded-xl bg-white/5" />
      <div className="mt-10 h-[220px] w-[300px] animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

/**
 * The event is on, and a guest who had said yes may still need its address, or
 * to link the account that shows it (api#840).
 */
function ClosedAddress({ token, error }: { token: string; error: unknown }) {
  const { onLink, linking } = useLinkToAccount(token);
  const sent = closedAddress(error);
  const state = sent && addressState(sent);
  if (!state || state.status === "accept" || state.status === "unavailable") {
    return null;
  }
  return (
    <section
      aria-label="Where it is"
      className="mt-4 rounded-2xl border border-white/15 bg-surface p-6 text-center"
    >
      <h2 className="font-mono text-[11px] uppercase tracking-wider text-white/55">
        Where
      </h2>
      <div className="mt-1 text-[15px]">
        <InvitationAddress
          state={state}
          accountLink={sent.accountLink}
          onSignIn={signInHere(token)}
          onLink={onLink}
          linking={linking}
        />
      </div>
    </section>
  );
}

function ProblemState({ token, error }: { token: string; error: unknown }) {
  const problem = invitationProblem(error);
  if (problem === "closed") {
    // While the event is on the guest may be at the door (api#802).
    const team = closedDoorTeam(error);
    if (team.length) {
      return (
        <>
          <Notice
            title="This event has already started"
            body="Invitations can't be answered once the event is on."
          />
          <ClosedAddress token={token} error={error} />
          <DoorTeamSection team={team} className="mt-4" />
        </>
      );
    }
    return (
      <>
        <Notice
          title="This event has already started"
          body={
            closedAddress(error)
              ? "Invitations can't be answered once the event is on."
              : "Invitations can't be answered once the event is on. See you at the next one."
          }
        />
        <ClosedAddress token={token} error={error} />
      </>
    );
  }
  if (problem === "not_found") {
    return (
      <Notice
        title="This invitation link doesn't work any more"
        body="It may have been replaced by a newer one. Ask the host to send it again."
      />
    );
  }
  return (
    <Notice
      title="We couldn't open this invitation"
      body="Check your connection and try again."
      retry
    />
  );
}

function Notice({
  title,
  body,
  retry = false,
}: {
  title: string;
  body: string;
  retry?: boolean;
}) {
  return (
    <section className="mt-16 rounded-2xl border border-white/15 bg-surface p-6 text-center">
      <h1 className="font-display text-xl font-bold">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-white/70">{body}</p>
      {retry && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 h-11 rounded-xl border border-white/15 px-5 text-sm font-semibold"
        >
          Try again
        </button>
      )}
    </section>
  );
}
