import { expect, it, vi } from "vitest";
import api from "@/shared/lib/axios";
import { fetchVenuesByCategory } from "../useVenuesByCategory";

vi.mock("@/shared/lib/axios", () => ({ default: { get: vi.fn() } }));

it.each([
  ["all", {}],
  ["Hotel", { category: "hotel" }],
  ["beach-resort", { category: "beach_resort" }],
] as const)("loads %s with the venue list filter", async (category, params) => {
  const venues = [{ id: "venue-1", name: "The Loft" }];
  vi.mocked(api.get).mockResolvedValueOnce({ data: { venues, total: 1 } });
  expect(await fetchVenuesByCategory(category)).toEqual(venues);
  expect(api.get).toHaveBeenLastCalledWith("/venues", { params });
});
