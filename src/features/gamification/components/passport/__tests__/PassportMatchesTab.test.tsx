import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { IncomingMatchRequest } from "@/features/gamification/api/passport";
import {
  PassportMatchesTab,
  type PassportMatchesTabProps,
} from "../PassportMatchesTab";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
const respond = vi.hoisted(() => ({ mutate: vi.fn() }));
const previewData = vi.hoisted(() => ({
  request: {
    id: "line-1",
    type: "venue",
    status: "pending",
    agreedPrice: "52000",
    currency: "PHP",
  },
  package: {
    id: "tpl-1",
    name: "Garden Party",
    description: "An evening in the garden.",
    category: "social",
    status: "draft",
    city: "Dasmariñas",
    state: "Cavite",
    country: "Philippines",
    placeName: null,
    maxAttendees: 100,
    images: [],
    cancellationPolicy: null,
    host: { id: "host-1", name: "Host Reyes", imgId: null },
  },
  items: [
    {
      id: "line-1",
      type: "venue",
      name: "Bella Vista Ranch",
      category: null,
      quantity: null,
      isOptional: false,
      status: "pending",
      isYours: true,
    },
    {
      id: "line-2",
      type: "asset",
      name: "Speakers",
      category: "audio",
      quantity: 2,
      isOptional: true,
      status: "accepted",
      isYours: false,
    },
  ],
}));
vi.mock("@/features/gamification/hooks/usePassport", () => ({
  useRespondToMatch: () => ({ ...respond, isPending: false }),
  useMatchPreview: (req: unknown) => ({
    data: req ? previewData : undefined,
    isLoading: false,
    isError: false,
  }),
}));

const invite: IncomingMatchRequest = {
  id: "line-1",
  matchRequestStatus: "pending",
  matchedAt: null,
  description: null,
  date: null,
  type: "venue",
  provider: null,
  item: { id: "venue-1", name: "Bella Vista Ranch" },
  template: {
    id: "tpl-1",
    name: "Garden Party",
    category: "other",
    targetCity: null,
    targetState: null,
    owner: { id: "host-1", name: "Host Reyes", imgId: null },
  },
};

function renderTab(props: Partial<PassportMatchesTabProps>) {
  return render(
    <PassportMatchesTab
      isEventFoxer={false}
      isProvider={false}
      clientInboxPage={undefined}
      clientInboxLoading={false}
      clientInboxAll={[]}
      onLoadMoreClientInbox={vi.fn()}
      outgoingGroups={[]}
      outgoingLoading={false}
      incomingRequests={[]}
      incomingLoading={false}
      {...props}
    />,
  );
}

const switcherButton = (name: string) => screen.queryByRole("button", { name });

describe("PassportMatchesTab", () => {
  it("shows a Supplier's only list at once, with no switcher", () => {
    renderTab({ isProvider: true, incomingRequests: [invite] });
    expect(
      screen.getByRole("heading", { name: "Incoming requests" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Host Reyes")).toBeInTheDocument();
    expect(switcherButton("Incoming")).not.toBeInTheDocument();
    expect(
      screen.queryByText("No client requests yet"),
    ).not.toBeInTheDocument();
  });

  it("keeps the switcher for an Event Foxer, opening on the Client Inbox", () => {
    renderTab({ isEventFoxer: true });
    expect(switcherButton("Client Inbox")).toBeInTheDocument();
    expect(switcherButton("My Requests")).toBeInTheDocument();
    expect(switcherButton("Incoming")).not.toBeInTheDocument();
    expect(screen.getByText("No client requests yet")).toBeInTheDocument();
  });

  it("lets someone with both roles switch to their incoming requests", async () => {
    renderTab({
      isEventFoxer: true,
      isProvider: true,
      incomingRequests: [invite],
    });
    expect(screen.queryByText("Host Reyes")).not.toBeInTheDocument();
    await userEvent.click(switcherButton("Incoming")!);
    expect(screen.getByText("Host Reyes")).toBeInTheDocument();
  });

  it("opens the whole plan when a request is clicked", async () => {
    renderTab({ isProvider: true, incomingRequests: [invite] });
    await userEvent.click(
      screen.getByRole("button", { name: "See the plan for Garden Party" }),
    );
    expect(screen.getByText("An evening in the garden.")).toBeInTheDocument();
    expect(screen.getByText("Up to 100")).toBeInTheDocument();
    expect(screen.getByText("2 × Speakers")).toBeInTheDocument();
    expect(screen.getByText("Agreed")).toBeInTheDocument();
  });

  it("answers from the plan's panel, not blind from the list", async () => {
    renderTab({ isProvider: true, incomingRequests: [invite] });
    expect(switcherButton("Accept")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Review" }));
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(respond.mutate).toHaveBeenCalledWith(
      { matchId: "line-1", type: "venue", status: "accepted" },
      expect.anything(),
    );
  });

  it("shows no empty switcher to a user with neither role", () => {
    renderTab({});
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
