/** Keep old application URLs readable while using the current API kind. */
export function applicationTypeFromQuery(
  value: string | undefined,
): "provider" | "eventCoordinator" {
  if (value === "organizer" || value === "eventCoordinator") {
    return "eventCoordinator";
  }
  return "provider";
}

export function eventCoordinatorSubmission<T>(data: T) {
  return { roleType: "eventCoordinator" as const, data };
}
