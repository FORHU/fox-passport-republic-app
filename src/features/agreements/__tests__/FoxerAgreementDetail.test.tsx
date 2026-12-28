import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptMyAgreement, declineMyAgreement, fetchMyAgreement } from "@/shared/api/agreements";
import { FoxerAgreementDetail } from "../FoxerAgreementDetail";

vi.mock("@/shared/api/agreements", () => ({
  acceptMyAgreement: vi.fn(),
  declineMyAgreement: vi.fn(),
  fetchMyAgreement: vi.fn(),
}));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));

const detail = {
  id: "a1", status: "awaiting_acceptance", reason: null, signBy: null,
  contentHash: "a".repeat(64),
  document: { title: "Foxer terms", clauses: [{ key: "c", heading: "Conduct", body: "Be respectful." }], termsDefinition: [], partyName: "Foxer", templateVersion: 1, terms: {} },
  signatures: [], events: [],
};
const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>;

describe("FoxerAgreementDetail", () => {
  beforeEach(() => { vi.clearAllMocks(); vi.mocked(fetchMyAgreement).mockResolvedValue(detail as never); });

  it("requires the acknowledgement and submits the hash for the displayed copy", async () => {
    render(<FoxerAgreementDetail id="a1" />, { wrapper });
    expect(await screen.findByText("Be respectful.")).toBeTruthy();
    const accept = screen.getByRole("button", { name: "Accept and sign" });
    expect(accept).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(accept);
    await waitFor(() => expect(acceptMyAgreement).toHaveBeenCalledWith("a1", "a".repeat(64)));
  });

  it("reloads the agreement when the API says its signed content changed", async () => {
    vi.mocked(acceptMyAgreement).mockRejectedValueOnce({ response: { status: 409 } });
    render(<FoxerAgreementDetail id="a1" />, { wrapper });
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Accept and sign" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This agreement changed");
    await waitFor(() => expect(fetchMyAgreement).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("allows declining after acceptance while the company countersignature is pending", async () => {
    vi.mocked(fetchMyAgreement).mockResolvedValue({ ...detail, status: "awaiting_countersignature", signBy: "2027-01-15T00:00:00Z" } as never);
    render(<FoxerAgreementDetail id="a1" />, { wrapper });
    expect(await screen.findByText(/Please respond by/)).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Decline agreement" }));
    await waitFor(() => expect(declineMyAgreement).toHaveBeenCalledWith("a1", undefined));
  });
});
