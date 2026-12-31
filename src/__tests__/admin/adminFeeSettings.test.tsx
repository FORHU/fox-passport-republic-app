import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import AdminFeeSettings from "@/features/admin/components/AdminFeeSettings";
import { CommissionCard } from "@/features/dashboard/components/CommissionCard";
import { categoriesFor } from "@/shared/api/platform-fee-configs";
import { parsePercent } from "@/shared/lib/percent";

const show = (page: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {page}
    </QueryClientProvider>,
  );
const gear = (percentage: number) => ({
  key: "asset",
  label: "Gear booked directly",
  percentage,
  fixedAmount: null,
  defaultPercentage: 5,
  rule: null,
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("the fee settings", () => {
  it("saves one fee once the admin confirms it", async () => {
    api.get.mockResolvedValue({ data: { data: [gear(5)] } });
    api.put.mockResolvedValue({ data: { data: gear(11) } });
    const asked = vi.spyOn(window, "confirm").mockReturnValue(true);
    const onSaved = vi.fn();
    show(<AdminFeeSettings onSaved={onSaved} />);
    const box = await screen.findByLabelText("Gear booked directly");
    expect((box as HTMLInputElement).value).toBe("5");
    fireEvent.change(box, { target: { value: "11" } });
    fireEvent.click(screen.getByLabelText("Save Gear booked directly"));
    expect(asked.mock.calls[0][0]).toContain("from 5% to 11%");
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(api.put).toHaveBeenCalledWith(
      "/admin/platform-fee-configs/settings/asset",
      { percentage: 11 },
    );
  });

  it("sends nothing for a wrong number, or when the admin says no", async () => {
    api.get.mockResolvedValue({ data: { data: [gear(5)] } });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    show(<AdminFeeSettings onSaved={vi.fn()} />);
    const box = await screen.findByLabelText("Gear booked directly");
    for (const value of ["101", "-1", "abc", "", "7"]) {
      fireEvent.change(box, { target: { value } });
      fireEvent.submit(box.closest("form")!);
    }
    expect(api.put).not.toHaveBeenCalled();
  });

  it("offers only the categories the API takes for each kind of fee", () => {
    expect(categoriesFor("event_item")).toEqual(["venue", "asset", "service"]);
    expect(categoriesFor("asset")).toEqual([]);
    expect(categoriesFor("sponsorship")).toContain("wedding");
  });

  it("reads a typed percentage", () => {
    expect(parsePercent(" 11.5% ")).toBe(11.5);
    expect(parsePercent("0")).toBe(0);
    for (const bad of ["100.01", "1.234", "1e2", "5,5"]) {
      expect(parsePercent(bad)).toBeNull();
    }
  });
});

describe("the Event Foxer's commission", () => {
  it("says what 0% means, saves a rate and names the events that keep theirs", async () => {
    api.get.mockResolvedValue({ data: { data: { commissionPct: 0 } } });
    api.put.mockResolvedValue({
      data: {
        data: {
          commissionPct: 12.5,
          eventsKeepingTheirRate: [
            { id: "e1", name: "Beach day", commissionPct: 0 },
          ],
        },
      },
    });
    show(<CommissionCard />);
    expect(await screen.findByText(/you earn nothing/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Your commission"), {
      target: { value: "12.5" },
    });
    expect(screen.getByText(/you earn ₱1,250.00/)).toBeTruthy();
    fireEvent.click(screen.getByText("Save"));
    expect(await screen.findByText(/Beach day \(0%\)/)).toBeTruthy();
    expect(api.put).toHaveBeenCalledWith("/profile/commission", {
      commissionPct: 12.5,
    });
  });
});
