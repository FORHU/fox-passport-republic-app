import { EVENT_CATEGORIES } from "@/features/event/data/eventBuilderData";

/** The editor's label for a category the API stores, like `wedding`. */
export function categoryLabelOf(stored: unknown): string {
  const key = String(stored ?? "")
    .trim()
    .toLowerCase();
  return (
    EVENT_CATEGORIES.find((label) => label.toLowerCase() === key) ?? "Other"
  );
}

/** The API's value for one of the editor's labels. */
export const categoryValueOf = (label: string) =>
  categoryLabelOf(label).toLowerCase();
