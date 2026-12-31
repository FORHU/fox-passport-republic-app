import { redirect } from "next/navigation";

/**
 * Reviews start from a completed booking, so there is nothing to pick here.
 * Kept for old links (app#662).
 */
export default function ReviewSelectPage() {
  redirect("/booking");
}
