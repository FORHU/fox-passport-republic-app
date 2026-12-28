import type { ServiceSession } from "@/features/booking/lib/serviceSessions";

/**
 * A service booking's separate sessions, one line each (api#857). One session
 * shows nothing here: its date and time already show where they always have.
 */
export function ServiceSessionsList({
  sessions,
  className = "",
}: {
  sessions?: readonly ServiceSession[] | null;
  className?: string;
}) {
  if (!sessions || sessions.length < 2) return null;
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  return (
    <div className={className}>
      <p className="text-text-muted text-[10px] uppercase tracking-wider mb-1">
        {sessions.length} sessions
      </p>
      <ul className="space-y-1" aria-label="Sessions">
        {sessions.map((s) => (
          <li key={s.startAt} className="text-white text-sm">
            <span className="font-bold">{day(s.startAt)}</span>
            <span className="text-white/60">
              {" "}
              · {time(s.startAt)} – {time(s.endAt)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
