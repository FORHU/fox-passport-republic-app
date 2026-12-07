import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPlace, listMyPlaces, type NewPlace } from "@/shared/api/places";

export const placeKeys = {
  mine: ["places", "mine"] as const,
};

/** The signed-in person's own Places, archived ones included. */
export function useMyPlaces(enabled = true) {
  return useQuery({
    queryKey: placeKeys.mine,
    queryFn: listMyPlaces,
    enabled,
  });
}

export function useCreatePlace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NewPlace) => createPlace(input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: placeKeys.mine }),
  });
}
