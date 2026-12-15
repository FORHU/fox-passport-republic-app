/**
 * Why an admin rejected this listing, as they wrote it (D6). The API sends
 * the reason only to the owner and admins, and clears it once the listing is
 * approved, so it shows only on the owner's own rejected listing.
 */
export function RejectionNote({
  status,
  reason,
  className = "",
}: {
  status: string;
  reason?: string | null;
  className?: string;
}) {
  const s = status.toLowerCase();
  if (!reason || (s !== "rejected" && s !== "archived")) return null;
  return (
    <p className={`text-xs text-red-300/90 ${className}`}>
      <span className="font-bold">Rejected:</span> {reason}
    </p>
  );
}
