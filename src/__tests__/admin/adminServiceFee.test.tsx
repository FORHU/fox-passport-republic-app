import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import AdminServiceFee from "@/features/admin/components/AdminServiceFee";

const version = (over: object = {}) => ({
  id: "p1",
  version: 1,
  mode: "unified",
  percentage: 11,
  overridesEnabled: false,
  overrides: { event: null, venue: null, asset: null, service: null },
  note: null,
  approvalReference: null,
  activatedAt: null,
  updatedAt: "2026-12-31T10:00:00.000Z",
  ...over,
});
const overview = (over: object = {}) => ({
  mode: "legacy",
  current: null,
  draft: null,
  history: [],
  activationAllowed: false,
  comparison: [
    {
      scope: "event",
      label: "Events and packages",
      now: { percentage: 5, processingPercentage: 3, fixedAmount: null },
      draft: null,
    },
    {
      scope: "venue",
      label: "Venues",
      now: { percentage: 5, processingPercentage: 0, fixedAmount: null },
      draft: null,
    },
  ],
  ...over,
});
const show = (data: object) => {
  api.get.mockResolvedValue({ data: { data } });
  const onChanged = vi.fn();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminServiceFee onChanged={onChanged} />
    </QueryClientProvider>,
  );
  return onChanged;
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("the FoxPassport service fee page", () => {
  it("shows today's fees and saves a draft", async () => {
    api.put.mockResolvedValue({});
    const onChanged = show(overview());
    expect(await screen.findByText("5% + 3% processing")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("One fee for every booking"), {
      target: { value: "11" },
    });
    fireEvent.click(
      screen.getByLabelText("Use a different rate for some bookings"),
    );
    fireEvent.change(screen.getByLabelText("Events and packages"), {
      target: { value: "11.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(api.put).toHaveBeenCalledWith(
      "/admin/platform-fee-configs/policy/draft",
      {
        percentage: 11,
        overridesEnabled: true,
        overrides: { event: 11.5, venue: null },
      },
    );
  });

  it("sends nothing for a wrong number", async () => {
    show(overview());
    const box = await screen.findByLabelText("One fee for every booking");
    for (const value of ["", "101", "-1", "x"]) {
      fireEvent.change(box, { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    }
    expect(api.put).not.toHaveBeenCalled();
  });

  it("offers no way to activate before approval", async () => {
    show(overview({ draft: version() }));
    expect(await screen.findByText(/until its rate is approved/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Activate" })).toBeNull();
  });

  it("activates the draft that was read, with where it was approved", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.post.mockResolvedValue({});
    show(overview({ draft: version(), activationAllowed: true }));
    const button = await screen.findByRole("button", { name: "Activate" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Where the approval is recorded"), {
      target: { value: "D23" },
    });
    fireEvent.click(button);
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/platform-fee-configs/policy/draft/activate",
        {
          id: "p1",
          reviewedAt: "2026-12-31T10:00:00.000Z",
          approvalReference: "D23",
        },
      ),
    );
  });

  it("goes back to the separate fees", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    api.post.mockResolvedValue({});
    show(overview({ mode: "unified", current: version() }));
    const box = await screen.findByLabelText("Where the approval is recorded");
    fireEvent.change(box, { target: { value: "Owner, by chat" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Go back to separate fees" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/platform-fee-configs/policy/legacy",
        { approvalReference: "Owner, by chat" },
      ),
    );
  });
});
