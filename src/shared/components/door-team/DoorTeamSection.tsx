import type { DoorRole, DoorTeamMember } from "./door-team.types";

/** The same words as the app's "Who runs the door" (mobile#594). */
const ROLE_LABEL: Record<DoorRole, string> = {
  owner: "Host",
  organizer: "Organizer",
  check_in_helper: "Door helper",
  venue_staff: "Venue staff",
};

/**
 * "Who runs the door" (app#511): the people a guest can trust to check them
 * in, so a stranger with a phone can't pass as the door team. Nothing when the
 * API sends no one, which is what staff and people with no place on the
 * booking get.
 *
 * Gestalt: one card holds the team (common region); every person is the same
 * row of photo, name and part (similarity), the part lined up on the right
 * (continuity).
 */
export function DoorTeamSection({
  team,
  className = "",
}: {
  team?: DoorTeamMember[] | null;
  className?: string;
}) {
  if (!team?.length) return null;
  return (
    <section
      aria-label="Who runs the door"
      className={`rounded-2xl border border-[#2a2a31] bg-surface p-5 text-left ${className}`}
    >
      <h2 className="font-display text-base font-extrabold text-white">
        Who runs the door
      </h2>
      <p className="mt-0.5 text-xs text-white/55">
        Only these people check guests in.
      </p>
      <ul className="mt-2">
        {team.map((member, i) => (
          // The API sends no ids; the list is read-only and never reordered.
          <li key={i} className="flex items-center gap-3 py-1.5">
            {member.photo ? (
              <img
                src={member.photo}
                alt=""
                className="h-9 w-9 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-extrabold text-white"
              >
                {(member.name.trim()[0] ?? "?").toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-white">
              {member.name}
            </span>
            <span className="shrink-0 text-xs text-white/70">
              {ROLE_LABEL[member.role]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
