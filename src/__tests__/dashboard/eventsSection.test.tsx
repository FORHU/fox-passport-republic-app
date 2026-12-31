import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { EventsSection } from "@/features/dashboard/components/EventsSection";
import type { EventItem } from "@/features/dashboard/data/dashboardData";
import { packageStandingFromTemplate } from "@/shared/lib/packageStanding";

vi.mock("next/image", () => ({
  default: ({ alt, fill: _fill, ...props }: any) => (
    <img src="mock.png" alt={alt ?? ""} {...props} />
  ),
}));

// Money reads the currency context; the amount itself is not under test.
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));

/**
 * BUG-20 (app#136): the warning shows only when the venue really needs
 * confirming, and the card's actions follow the API's status.
 */

function event(overrides: Partial<EventItem>): EventItem {
  return {
    id: "e1",
    title: "Launch Night",
    date: "Oct 1, 2026",
    loc: "Makati",
    type: "corporate",
    status: "published",
    venueConfirmation: "confirmed",
    package: null,
    booked: null,
    capacity: 120,
    revenue: null,
    img: "",
    ...overrides,
  };
}

function renderCard(ev: EventItem) {
  render(<EventsSection events={[ev]} onEdit={vi.fn()} onDelete={vi.fn()} />);
  return screen.getByRole("article", { name: "Launch Night" });
}

const WARNINGS = [
  "No venue confirmed yet",
  "Waiting for the venue to confirm",
  "Venue declined, choose another",
  "Missing venue confirmation",
];

function expectNoWarning(card: HTMLElement) {
  for (const text of WARNINGS) {
    expect(within(card).queryByText(text)).not.toBeInTheDocument();
  }
}

describe("EventsSection venue warning", () => {
  it("shows no warning for a published event with a confirmed venue", () => {
    const card = renderCard(event({}));
    expectNoWarning(card);
    expect(within(card).getByText("Booked")).toBeInTheDocument();
    expect(within(card).queryByTitle("Delete draft")).not.toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Continue Editing" }),
    ).not.toBeInTheDocument();
  });

  it("opens the editor once from a published card's edit button", () => {
    const onEdit = vi.fn();
    render(<EventsSection events={[event({ id: "e9" })]} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit event" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith("e9");
  });

  it("opens the editor from the title by keyboard and from a click on the card", () => {
    const onEdit = vi.fn();
    render(<EventsSection events={[event({ id: "e9" })]} onEdit={onEdit} />);

    // A real button, so Enter and Space click it.
    fireEvent.click(screen.getByRole("button", { name: "Launch Night" }));
    expect(onEdit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("article", { name: "Launch Night" }));
    expect(onEdit).toHaveBeenCalledTimes(2);
  });

  it("warns on a published event whose venue was never confirmed", () => {
    const card = renderCard(event({ venueConfirmation: "missing" }));
    expect(
      within(card).getByText("No venue confirmed yet"),
    ).toBeInTheDocument();
    expect(within(card).queryByTitle("Delete draft")).not.toBeInTheDocument();
  });

  it("shows no venue line on a published event while the API doesn't say (null)", () => {
    expectNoWarning(renderCard(event({ venueConfirmation: null })));
  });

  it("keeps draft actions but no venue line on a draft the API doesn't say about", () => {
    const card = renderCard(
      event({ status: "draft", venueConfirmation: null }),
    );
    expectNoWarning(card);
    expect(within(card).getByTitle("Delete draft")).toBeInTheDocument();
  });

  it("says the venue is still deciding on a pending event", () => {
    const card = renderCard(
      event({ status: "pending", venueConfirmation: "pending" }),
    );
    expect(
      within(card).getByText("Waiting for the venue to confirm"),
    ).toBeInTheDocument();
    expect(within(card).queryByTitle("Delete draft")).not.toBeInTheDocument();
    expect(within(card).queryByText("Booked")).not.toBeInTheDocument();
  });

  it("offers draft actions with the declined note on a draft", () => {
    const card = renderCard(
      event({ status: "draft", venueConfirmation: "declined" }),
    );
    expect(
      within(card).getByText("Venue declined, choose another"),
    ).toBeInTheDocument();
    expect(within(card).getByTitle("Delete draft")).toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "Continue Editing" }),
    ).toBeInTheDocument();
  });

  it("offers draft actions without a warning when the draft's venue is confirmed", () => {
    const card = renderCard(event({ status: "draft" }));
    expectNoWarning(card);
    expect(within(card).getByTitle("Delete draft")).toBeInTheDocument();
  });

  it("offers Edit, not Delete, on a rejected event", () => {
    const card = renderCard(event({ status: "rejected" }));
    expectNoWarning(card);
    expect(
      within(card).getByRole("button", { name: "Edit" }),
    ).toBeInTheDocument();
    expect(within(card).queryByTitle("Delete draft")).not.toBeInTheDocument();
  });

  it("draws an empty booked bar instead of NaN when the count is unknown", () => {
    const card = renderCard(event({ booked: null, capacity: null }));
    const bar = card.querySelector(".bg-accent.rounded-full") as HTMLElement;
    expect(bar.style.width).toBe("0%");
  });
});

describe("EventsSection status badge", () => {
  it("only displays the event's status: no menu to open", () => {
    const card = renderCard(event({ status: "published" }));
    const badge = within(card).getByText("Published");
    // A label, not a button with an expandable menu.
    expect(badge.closest("[aria-expanded]")).toBeNull();
    fireEvent.click(badge);
    expect(within(card).queryByText("Ongoing")).not.toBeInTheDocument();
  });
});

describe("EventsSection package status line (mobile#509 parity)", () => {
  const line = (matchRequestStatus: string, name: string) => ({
    id: name,
    matched: true,
    matchRequestStatus,
    asset: { name, ownerId: `owner-${name}` },
  });

  it("counts agreed Suppliers and shows a declined one in red", () => {
    const card = renderCard(
      event({
        status: "draft",
        package: packageStandingFromTemplate({
          status: "draft",
          templateAssets: [
            line("accepted", "Speakers"),
            line("accepted", "Lights"),
            line("declined", "Stage"),
          ],
        }),
      }),
    );
    const text = within(card).getByText("2 of 3 Suppliers agreed · 1 declined");
    expect(text).toHaveClass("text-red-400");
  });

  it("shows an expired Supplier in amber", () => {
    const card = renderCard(
      event({
        status: "draft",
        package: packageStandingFromTemplate({
          status: "draft",
          templateAssets: [
            line("accepted", "Speakers"),
            line("expired", "Stage"),
          ],
        }),
      }),
    );
    expect(
      within(card).getByText("1 of 2 Suppliers agreed · 1 didn't answer"),
    ).toHaveClass("text-amber-400");
  });

  it("links to the status page without opening the editor", () => {
    const onEdit = vi.fn();
    render(
      <EventsSection
        events={[
          event({
            id: "t7",
            status: "pending",
            package: packageStandingFromTemplate({
              status: "pending",
              templateAssets: [line("accepted", "Speakers")],
            }),
          }),
        ]}
        onEdit={onEdit}
      />,
    );
    expect(
      screen.getByText("Sent · the admin is checking it"),
    ).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "See status" });
    expect(link).toHaveAttribute("href", "/creator-dashboard/events/t7/status");
    // jsdom can't navigate; only whether the card also opened matters.
    link.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(link);
    expect(onEdit).not.toHaveBeenCalled();
  });

  it("says nothing when there is no package standing", () => {
    renderCard(event({ package: null }));
    expect(
      screen.queryByRole("link", { name: "See status" }),
    ).not.toBeInTheDocument();
  });
});
