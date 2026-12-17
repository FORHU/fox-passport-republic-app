import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useAuthStore } from "@/shared/auth/useAuthStore";
import { AdminEventsTable } from "../AdminEventsTable";

const template = {
  id: "pending-template-1",
  name: "Garden Dinner Package",
  description: "An outdoor dinner package",
  category: "social",
  status: "pending",
  isPublic: false,
  targetCity: "Manila",
  targetCountry: "Philippines",
  createdAt: "2026-12-12T00:00:00.000Z",
  images: [{ id: "image-1", url: "/garden.jpg", name: "Garden" }],
  ownerId: "foxer-1",
  owner: { id: "foxer-1", name: "Event Foxer" },
  maxAttendees: 40,
};

function renderTable() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AdminEventsTable events={[template]} isLoading={false} />
    </QueryClientProvider>,
  );
}

describe("AdminEventsTable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.patch.mockResolvedValue({});
    useAuthStore.getState().login({
      user: {
        id: "admin-1",
        email: "admin@example.test",
        name: "Admin",
        systemRole: "admin",
        roleType: [],
        permissions: ["queue:read", "queue:decide"],
      } as never,
    });
  });

  it("renders Event Template fields and approves by template id", async () => {
    renderTable();

    expect(screen.getByText("Garden Dinner Package")).toBeInTheDocument();
    expect(screen.getByText("Event Foxer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Details/ }));
    expect(screen.getByText("social")).toBeInTheDocument();
    expect(screen.getByText("PENDING")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        "/admin/event-templates/pending-template-1/approve",
      ),
    );
  });

  // D6: a rejection needs a reason of 10 to 1,000 characters, sent trimmed.
  it("rejects only with a reason of at least 10 characters, sent trimmed", async () => {
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));

    const box = screen.getByPlaceholderText(/Event details are incomplete/);
    expect(box).toHaveAttribute("maxLength", "1000");
    const confirm = screen.getByRole("button", { name: "Confirm Rejection" });

    fireEvent.change(box, { target: { value: "  123456789  " } });
    expect(confirm).toBeDisabled();
    expect(screen.getByText("1 more character required")).toBeInTheDocument();

    fireEvent.change(box, { target: { value: "  Blurry photos.  " } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        "/admin/event-templates/pending-template-1/reject",
        { reason: "Blurry photos." },
      ),
    );
  });
});
