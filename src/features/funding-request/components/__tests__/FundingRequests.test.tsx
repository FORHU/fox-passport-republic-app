import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CreateFundingRequestForm } from "../CreateFundingRequestForm";
import { FundingRequestCard } from "../FundingRequestCard";
import * as hooks from "@/features/funding-request/hooks/useFundingRequests";
import type { FundingRequest } from "@/features/funding-request/types/fundingRequest.types";

vi.mock("@/features/funding-request/hooks/useFundingRequests");

// api#537 phase 4: an Event Foxer asks every Investor for funds or services.
describe("CreateFundingRequestForm", () => {
  const mutateAsync = vi.fn();
  const onDone = vi.fn();
  const events = [
    { id: "e1", name: "Demo day", startAt: "2026-12-02T03:00:00.000Z" },
  ];
  const specialties = [{ slug: "catering", name: "Catering" }];

  beforeEach(() => {
    vi.clearAllMocks();
    (hooks.useCreateFundingRequest as any).mockReturnValue({
      mutateAsync,
      isPending: false,
    });
  });

  it("won't send funds without an amount", async () => {
    render(
      <CreateFundingRequestForm
        events={events}
        specialties={specialties}
        onDone={onDone}
      />,
    );
    fireEvent.change(screen.getByLabelText("What is it for? *"), {
      target: { value: "Cover the venue price for demo day." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Enter how much money you need.",
    );
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("sends the event, the amount and the purpose", async () => {
    mutateAsync.mockResolvedValue({ id: "fr1" });
    render(
      <CreateFundingRequestForm
        events={events}
        specialties={specialties}
        onDone={onDone}
      />,
    );
    fireEvent.change(screen.getByLabelText("Amount needed (PHP) *"), {
      target: { value: "20000" },
    });
    fireEvent.change(screen.getByLabelText("What is it for? *"), {
      target: { value: "Cover the venue price for demo day." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post request" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync.mock.calls[0][0]).toEqual({
      eventId: "e1",
      purpose: "Cover the venue price for demo day.",
      needs: "funds",
      amountNeeded: 20000,
      servicesNeeded: undefined,
    });
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("says so when there is no upcoming event to ask for", () => {
    render(
      <CreateFundingRequestForm
        events={[]}
        specialties={specialties}
        onDone={onDone}
      />,
    );
    expect(
      screen.getByText("You have no upcoming events to ask funding for."),
    ).toBeInTheDocument();
  });
});

describe("FundingRequestCard", () => {
  const request: FundingRequest = {
    id: "fr1",
    requesterId: "foxer",
    eventId: "e1",
    purpose: "Catering for 200 guests.",
    needs: "services",
    servicesNeeded: ["catering"],
    status: "open",
    createdAt: "2026-12-01T00:00:00.000Z",
    event: { id: "e1", name: "Demo day" },
    _count: { proposals: 0 },
  };

  it("lets an Investor answer an open request", () => {
    const onAnswer = vi.fn();
    render(
      <FundingRequestCard
        request={request}
        specialtyName={() => "Catering"}
        onAnswer={onAnswer}
      />,
    );
    expect(screen.getByText("Catering")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Answer with a proposal" }),
    );
    expect(onAnswer).toHaveBeenCalledWith(request);
  });

  it("offers no action on a closed request", () => {
    render(
      <FundingRequestCard
        request={{ ...request, status: "closed" }}
        specialtyName={(s) => s}
        onAnswer={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Closed")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
