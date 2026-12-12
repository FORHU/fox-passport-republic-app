import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ScanResultFeedback } from "@/app/creator-dashboard/_components/scanner/ScanResultFeedback";

/** app#515: what the door sees after a scan. */

const handlers = () => ({
  onReset: vi.fn(),
  onChooseEvent: vi.fn(),
  onConfirmChangedMind: vi.fn(),
});

describe("ScanResultFeedback", () => {
  it("shows who was checked in and for which event", () => {
    render(
      <ScanResultFeedback
        scanState="success"
        lastResult={{
          personName: "Ada Reyes",
          eventName: "Launch",
          message: "Checked in",
        }}
        {...handlers()}
      />,
    );

    expect(screen.getByText("Ada Reyes")).toBeInTheDocument();
    expect(screen.getByText("Launch")).toBeInTheDocument();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
  });

  it("lists the events to pick from and reports the one chosen", async () => {
    const h = handlers();
    render(
      <ScanResultFeedback
        scanState="choose"
        lastResult={{
          personName: "Jo",
          choices: [
            { eventId: "e1", eventName: "Launch" },
            { eventId: "e2", eventName: "Party" },
          ],
        }}
        {...h}
      />,
    );

    expect(screen.getByText("Which event?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Party" }));

    expect(h.onChooseEvent).toHaveBeenCalledWith("e2");
  });

  it("stops a guest who said no, until the door confirms they said yes", async () => {
    const h = handlers();
    render(
      <ScanResultFeedback
        scanState="declined"
        lastResult={{ personName: "Jo", eventName: "Launch" }}
        {...h}
      />,
    );

    expect(
      screen.getByText("Jo said no to this invitation"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(h.onReset).toHaveBeenCalled();
    expect(h.onConfirmChangedMind).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Yes, check them in" }),
    );
    expect(h.onConfirmChangedMind).toHaveBeenCalledTimes(1);
  });

  it("shows the reason for a refusal", () => {
    render(
      <ScanResultFeedback
        scanState="error"
        lastResult={{ message: "Not on an event here today" }}
        {...handlers()}
      />,
    );

    expect(screen.getByText("Not on an event here today")).toBeInTheDocument();
  });
});
