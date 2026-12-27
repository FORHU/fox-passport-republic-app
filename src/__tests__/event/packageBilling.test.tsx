import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PackageBillingField } from "@/features/event/components/event-builder/PackageBillingField";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { packageBillingLabel } from "@/shared/lib/packageBilling";

/**
 * A package is priced per day (the default, as before) or once for the whole
 * event (api#858). The API prices it; these only choose and show the basis.
 */
describe("package billing", () => {
  beforeEach(() => useEventBuilderStore.getState().reset());

  it("starts per day, and the Event Foxer can pick per event", () => {
    render(<PackageBillingField />);
    const perDay = screen.getByRole("radio", { name: /per day/i });
    const perEvent = screen.getByRole("radio", { name: /per event/i });
    expect(perDay).toBeChecked();
    expect(useEventBuilderStore.getState().billing).toBe("per_day");
    fireEvent.click(perEvent);
    expect(perEvent).toBeChecked();
    expect(useEventBuilderStore.getState().billing).toBe("per_event");
  });

  it("goes back to per day when the builder is reset", () => {
    useEventBuilderStore.getState().setBilling("per_event");
    useEventBuilderStore.getState().reset();
    expect(useEventBuilderStore.getState().billing).toBe("per_day");
  });

  it("labels the price; an older API's missing value is per day", () => {
    expect(packageBillingLabel("per_event")).toBe("per event");
    expect(packageBillingLabel("per_day")).toBe("per day");
    expect(packageBillingLabel(undefined)).toBe("per day");
  });
});
