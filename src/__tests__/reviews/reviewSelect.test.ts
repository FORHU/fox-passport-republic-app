import { describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("next/navigation", () => nav);

import ReviewSelectPage from "@/app/reviews/select/page";

// The page used to show the site's first four venues as "visited recently",
// with links that could only end at "not found" (app#662).
describe("/reviews/select", () => {
  it("sends people to their bookings, where reviews start", () => {
    expect(() => ReviewSelectPage()).toThrow("NEXT_REDIRECT /booking");
  });
});
