import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

/**
 * A Provider or Event Foxer's days off on the creator calendar: listed,
 * unblockable, and hidden from anyone without `calendar:self`.
 */

const authState = vi.hoisted(() => ({
  user: null as null | { id: string; permissions: string[] },
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (select: (s: typeof authState) => unknown) => select(authState),
}));

const unblock = vi.hoisted(() => vi.fn(async () => {}));
const block = vi.hoisted(() => vi.fn(async () => ({})));
const mine = vi.hoisted(() => ({
  data: [] as unknown[],
  isLoading: false,
}));
vi.mock("@/features/availability/hooks/useMyUnavailability", () => ({
  useMyUnavailability: () => ({
    ...mine,
    block: { mutateAsync: block, isPending: false },
    unblock: { mutateAsync: unblock, isPending: false },
  }),
}));
vi.mock("@/shared/hooks/useAvailability", () => ({
  useFoxerUnavailableDates: () => ({
    data: { dates: ["2026-12-10", "2026-12-20"] },
    isLoading: false,
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { MyAvailabilitySection } from "../MyAvailabilitySection";

beforeEach(() => {
  vi.clearAllMocks();
  authState.user = { id: "u1", permissions: ["calendar:self"] };
  mine.data = [
    { id: "r1", startDate: "2026-12-20", endDate: "2026-12-22", reason: "Trip" },
  ];
});

describe("MyAvailabilitySection", () => {
  it("renders nothing for someone who can't block days", () => {
    authState.user = { id: "u2", permissions: [] };
    const { container } = render(<MyAvailabilitySection />);
    expect(container).toBeEmptyDOMElement();
  });

  it("lists my blocked ranges with their note", () => {
    render(<MyAvailabilitySection />);
    expect(screen.getByRole("heading", { name: /Days off/ })).toBeInTheDocument();
    expect(screen.getByText("Trip")).toBeInTheDocument();
  });

  it("unblocks a range", async () => {
    render(<MyAvailabilitySection />);
    fireEvent.click(screen.getByRole("button", { name: /^Unblock / }));
    await waitFor(() => expect(unblock).toHaveBeenCalledWith("r1"));
  });

  it("says there's nothing blocked", () => {
    mine.data = [];
    render(<MyAvailabilitySection />);
    expect(screen.getByText("No days blocked.")).toBeInTheDocument();
  });
});
