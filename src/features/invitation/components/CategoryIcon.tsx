import type { EventCategory } from "@/features/invitation/types/invitation.types";

/**
 * The line icon for an event's category: the same drawings as the email's
 * no-photo band (api#570), so email and page match.
 */
const PATHS: Record<EventCategory, React.ReactNode> = {
  corporate: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 12h18" />
    </>
  ),
  birthday: (
    <>
      <path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z" />
      <path d="M4 15c2 1.5 4 1.5 5.3 0 1.4 1.5 4 1.5 5.4 0 1.3 1.5 3.3 1.5 5.3 0M12 11V7M12 4.5c.8-.8.8-1.7 0-2.5-.8.8-.8 1.7 0 2.5z" />
    </>
  ),
  wedding: (
    <>
      <circle cx="9" cy="14" r="5.5" />
      <circle cx="15" cy="14" r="5.5" />
      <path d="M10 5l2-2.5L14 5" />
    </>
  ),
  social: (
    <>
      <path
        d="M7 3h5l-.6 6a2 2 0 0 1-2 1.8A2 2 0 0 1 7.4 9z"
        transform="rotate(-12 9.5 7)"
      />
      <path
        d="M12 3h5l-.4 6a2 2 0 0 1-2 1.8 2 2 0 0 1-2-1.8z"
        transform="rotate(12 14.5 7)"
      />
      <path d="M8.7 11.5 7.8 20M15.3 11.5l.9 8.5M5.5 20h5M13.5 20h5" />
    </>
  ),
  other: (
    <path d="M12 3l2.2 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.8-.7z" />
  ),
};

export function CategoryIcon({
  category,
  size = 28,
}: {
  category: EventCategory;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[category]}
    </svg>
  );
}
