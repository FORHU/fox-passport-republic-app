import api from "@/shared/lib/axios";

/**
 * Places (epic api#517): a Citizen's or Foxer's own location, such as a home
 * or a garden, where an own-idea request or a package can be held. Private:
 * only its creator sees the address (`GET /v1/places/mine`).
 */
export interface MyPlace {
  type: "place";
  id: string;
  name: string;
  city: string;
  state: string | null;
  country: string;
  addressLine: string;
  lat: number;
  lng: number;
  notes: string | null;
  archived: boolean;
}

/** What `POST /v1/places` takes. In the Philippines the province and city
 * must be names from the API's list (PSGC). */
export interface NewPlace {
  name: string;
  addressLine: string;
  city: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  notes?: string;
}

export async function listMyPlaces(): Promise<MyPlace[]> {
  const { data } = await api.get("/places/mine");
  return data.data ?? [];
}

export async function createPlace(input: NewPlace): Promise<MyPlace> {
  const { data } = await api.post("/places", input);
  return data.data;
}

/** What `DELETE /v1/places/:id` says it did (api#641). */
export interface DeletedPlace {
  id: string;
  /** true: the Place and its address are gone. false: something (an event,
   * package, stamp or match request) uses it, so it was only archived. */
  removed: boolean;
}

export async function deletePlace(id: string): Promise<DeletedPlace> {
  const { data } = await api.delete(`/places/${encodeURIComponent(id)}`);
  return { id: data.data?.id ?? id, removed: data.data?.removed === true };
}
