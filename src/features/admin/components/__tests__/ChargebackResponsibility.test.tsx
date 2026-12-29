import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import ChargebackResponsibility from "../ChargebackResponsibility";

const old = {
  id: "a1",
  responsible: "undetermined",
  providerId: null,
  agreementId: null,
  reason: "Waiting for the photos.",
  evidence: "The client's message.",
  createdAt: "2026-12-20T00:00:00.000Z",
};
const answer = (assessments: object[], providers: object[]) =>
  api.get.mockResolvedValue({ data: { data: { assessments, providers } } });
const owner = {
  id: "u1",
  name: "Ana Gear",
  agreements: [
    { id: "g1", role: "providerFoxer", effectiveAt: "2026-12-01T00:00:00Z" },
  ],
};
const show = () => {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ChargebackResponsibility chargebackId="c1" />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Who was responsible?" }));
};
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** api#1003: the record of who was responsible for a chargeback. */
describe("ChargebackResponsibility", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saves a provider with the reason, evidence and agreement", async () => {
    answer([old], [owner]);
    api.post.mockResolvedValue({ data: {} });
    show();
    expect(await screen.findByText(/Waiting for the photos/)).toBeVisible();
    expect(screen.getByText(/takes no money from anyone/)).toBeVisible();

    const save = screen.getByRole("button", { name: "Save assessment" });
    type(/^Responsible/, "provider");
    type(/^Why/, "The gear never arrived.");
    type(/^Evidence/, "Photos of the empty hall.");
    expect(save).toBeDisabled();
    type(/^Which provider/, "u1");
    type(/^Signed agreement/, "g1");
    fireEvent.click(save);

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/payment-disputes/c1/assessments",
        {
          responsible: "provider",
          providerId: "u1",
          agreementId: "g1",
          reason: "The gear never arrived.",
          evidence: "Photos of the empty hall.",
        },
      ),
    );
  });

  it("offers no provider when none is known, and says why it was refused", async () => {
    answer([], []);
    api.post.mockRejectedValue({
      response: { data: { message: "Another admin has to assess this." } },
    });
    show();
    expect(await screen.findByText("Nobody assessed it yet.")).toBeVisible();
    expect(screen.getByRole("option", { name: "The provider" })).toBeDisabled();
    type(/^Why/, "Our own mistake here.");
    type(/^Evidence/, "The double charge in Stripe.");
    fireEvent.click(screen.getByRole("button", { name: "Save assessment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Another admin has to assess this.",
    );
    expect(screen.getByLabelText(/^Why/)).toHaveValue("Our own mistake here.");
  });
});
