import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/shared/lib/realtime", () => ({ pollWhileVisible: false }));
vi.mock("sonner", () => ({ toast }));

import AdminProviderSpecialtySuggestions from "../AdminProviderSpecialtySuggestions";

function renderQueue() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={client}>
      <AdminProviderSpecialtySuggestions />
    </QueryClientProvider>,
  );
}

describe("AdminProviderSpecialtySuggestions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({
      data: {
        data: [
          {
            id: "suggestion-1",
            name: "Event florist",
            createdAt: "2026-12-16T00:00:00.000Z",
            suggestedBy: {
              id: "provider-1",
              name: "Alex Provider",
              username: "alex",
            },
          },
        ],
      },
    });
    api.post.mockResolvedValue({ data: { success: true } });
  });

  it("loads the pending queue and submits a trimmed rejection reason", async () => {
    renderQueue();

    expect(await screen.findByText("Event florist")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(
      "/categories/provider-specialties/suggestions",
      { params: { status: "pending" } },
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Reject Event florist" }),
    );
    const reason = screen.getByRole("textbox", {
      name: "Reason for rejection",
    });
    const submit = screen.getByRole("button", { name: "Reject suggestion" });

    expect(reason).toHaveFocus();
    expect(submit).toBeDisabled();
    fireEvent.change(reason, { target: { value: " 123456789 " } });
    expect(submit).toBeDisabled();
    fireEvent.change(reason, { target: { value: "  Rejected: duplicate  " } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/categories/provider-specialties/suggestions/suggestion-1/reject",
        { reason: "Rejected: duplicate" },
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("heading", { name: "Provider specialty suggestions" }),
    ).toHaveFocus();
  });

  it("closes the rejection dialog with Escape and restores focus", async () => {
    renderQueue();

    const reject = await screen.findByRole("button", {
      name: "Reject Event florist",
    });
    fireEvent.click(reject);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(reject).toHaveFocus();
  });
});
