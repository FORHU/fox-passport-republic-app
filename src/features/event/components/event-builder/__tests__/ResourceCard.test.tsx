import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";
import { isRequestVenue } from "@/features/event/hooks/useEventBuilder";
import { ResourceCard } from "../ResourceCard";

vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));

const venue = (
  affiliationStatus: ResourceItem["affiliationStatus"],
): ResourceItem => ({
  id: "venue-1",
  name: "Casa Veranda Tagaytay",
  cost: 35000,
  icon: "location_city",
  desc: "Hillside venue.",
  resourceType: "venue",
  affiliationStatus,
});

describe("ResourceCard (api#459: any live venue can be invited)", () => {
  it("lets a host add a venue that isn't a partner's, saying it asks", async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <ResourceCard
        item={venue("none")}
        onDragStart={vi.fn()}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText("Sends a request")).toBeInTheDocument();
    expect(screen.queryByText("Apply to host here")).not.toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("draggable", "true");
    await userEvent.click(screen.getByRole("button", { name: /add/i }));
    expect(onSelect).toHaveBeenCalledWith(venue("none"));
  });

  it("still lets a pending application's venue be added", () => {
    render(
      <ResourceCard
        item={venue("pending")}
        onDragStart={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("Sends a request")).toBeInTheDocument();
    expect(screen.queryByText("Pending approval")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add/i })).toBeInTheDocument();
  });

  it("marks a partner's venue as joining at once", () => {
    render(
      <ResourceCard
        item={venue("approved")}
        onDragStart={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("Joins at once")).toBeInTheDocument();
  });

  it("tags nothing that isn't a venue", () => {
    render(
      <ResourceCard
        item={{ ...venue(undefined), resourceType: "asset", icon: "speaker" }}
        onDragStart={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.queryByText("Sends a request")).not.toBeInTheDocument();
    expect(screen.queryByText("Joins at once")).not.toBeInTheDocument();
  });
});

describe("isRequestVenue", () => {
  it("is true only for a venue the host has no approved tie to", () => {
    expect(isRequestVenue(venue("none"))).toBe(true);
    expect(isRequestVenue(venue("pending"))).toBe(true);
    expect(isRequestVenue(venue("approved"))).toBe(false);
    expect(isRequestVenue({ ...venue("none"), resourceType: "asset" })).toBe(
      false,
    );
  });
});
