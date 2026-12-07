import { describe, it, expect, vi, beforeEach } from "vitest";

/** Guests picked while booking are kept, with a retry, until saved (mobile#559). */

const h = vi.hoisted(() => ({
  append: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", () => ({
  appendAttendees: h.append,
  fetchBookingById: h.fetch,
}));

import { useUnsavedGuestsStore } from "../useUnsavedGuestsStore";

const ana = { firstName: "Ana", lastName: "Cruz", email: "ana@x.io" };
const ben = { firstName: "Ben", lastName: "Lim" };

const failure = (message: string) =>
  Object.assign(new Error("Request failed"), {
    response: { status: 409, data: { message } },
  });

describe("useUnsavedGuestsStore", () => {
  beforeEach(() => {
    h.append.mockReset();
    h.fetch.mockReset();
    useUnsavedGuestsStore.getState().reset();
  });

  it("forgets the guests once the server has them", async () => {
    h.append.mockResolvedValue([]);
    const ok = await useUnsavedGuestsStore.getState().save("b1", [ana, ben]);
    expect(ok).toBe(true);
    expect(h.append).toHaveBeenCalledWith("b1", [ana, ben]);
    expect(useUnsavedGuestsStore.getState().entries.b1).toBeUndefined();
  });

  it("keeps the guests and the server's reason when the save fails", async () => {
    h.append.mockRejectedValue(failure("Guest list is locked"));
    const ok = await useUnsavedGuestsStore.getState().save("b1", [ana, ben]);
    expect(ok).toBe(false);
    expect(useUnsavedGuestsStore.getState().entries.b1).toEqual({
      guests: [ana, ben],
      saving: false,
      message: "Guest list is locked",
    });
  });

  it("retries only the guests the server doesn't have yet", async () => {
    h.append.mockRejectedValueOnce(new Error("Network Error"));
    await useUnsavedGuestsStore.getState().save("b1", [ana, ben]);
    expect(useUnsavedGuestsStore.getState().entries.b1.message).toBe("");

    h.fetch.mockResolvedValue({ attendees: [{ id: "g1", ...ana }] });
    h.append.mockResolvedValue([]);
    const ok = await useUnsavedGuestsStore.getState().retry("b1");

    expect(ok).toBe(true);
    expect(h.append).toHaveBeenLastCalledWith("b1", [ben]);
    expect(useUnsavedGuestsStore.getState().entries.b1).toBeUndefined();
  });

  it("sends nothing on retry when every guest was saved after all", async () => {
    h.append.mockRejectedValueOnce(new Error("Network Error"));
    await useUnsavedGuestsStore.getState().save("b1", [ana]);
    h.fetch.mockResolvedValue({ attendees: [{ id: "g1", ...ana }] });
    await useUnsavedGuestsStore.getState().retry("b1");
    expect(h.append).toHaveBeenCalledTimes(1);
    expect(useUnsavedGuestsStore.getState().entries.b1).toBeUndefined();
  });
});
