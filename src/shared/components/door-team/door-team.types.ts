export type DoorRole =
  "owner" | "organizer" | "check_in_helper" | "venue_staff";

/**
 * Someone who may check guests in (api#605), as `doorTeam` on a booking or an
 * invitation: never an id or a contact.
 */
export interface DoorTeamMember {
  name: string;
  photo: string | null;
  role: DoorRole;
}
