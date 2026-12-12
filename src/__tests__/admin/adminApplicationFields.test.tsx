import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * app#536: the admin review shows every field and document an applicant
 * submitted, so nothing is approved unseen.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { AdminSubmissionsTable } from "@/features/admin/components/AdminSubmissionsTable";

const file = (id: string) => ({
  id,
  url: `https://files.test/${id}.png`,
  name: `${id}.png`,
  type: "image/png",
});

async function openApplication(application: Record<string, unknown>) {
  api.get.mockResolvedValue({
    data: {
      data: [
        {
          id: "req-1",
          userId: "u1",
          status: "pending",
          createdAt: "2026-12-01T00:00:00Z",
          user: { id: "u1", name: "Ana", email: "ana@test.com" },
          ...application,
        },
      ],
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminSubmissionsTable />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText("Ana"));
  await screen.findByText("Role Application");
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Admin review shows every submitted field (app#536)", () => {
  it("shows a Venue Foxer's business, contact, address, TIN and specializations", async () => {
    await openApplication({
      roleType: "venueFoxer",
      venueFoxerApplication: {
        businessName: "Fox Hall Inc.",
        contactNumber: "+63 917 000 0000",
        address: "12 Ayala Ave, Makati",
        tinNumber: "123-456-789-000",
        tinCountry: "Philippines",
        description: "A rooftop venue for 200 guests.",
        specializations: ["Weddings", "Concerts"],
      },
    });

    for (const text of [
      "Business Name",
      "Fox Hall Inc.",
      "Contact Number",
      "+63 917 000 0000",
      "12 Ayala Ave, Makati",
      "TIN Number",
      "123-456-789-000",
      "TIN Country",
      "Philippines",
      "Weddings, Concerts",
      "A rooftop venue for 200 guests.",
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it("shows a Provider's background clearance next to the other documents", async () => {
    await openApplication({
      roleType: "providerFoxer",
      providerFoxerApplication: {
        businessName: "Lights Co.",
        tinNumber: "987",
        nbiClearanceIdNumber: "NBI-42",
        specializations: [],
        validId1: file("id"),
        backgroundClearanceFile: file("clearance"),
      },
    });

    expect(screen.getByText("Lights Co.")).toBeTruthy();
    expect(screen.getByText("NBI-42")).toBeTruthy();
    expect(screen.getByText("Background Clearance")).toBeTruthy();
    expect(screen.queryByText("Specializations")).toBeNull();
  });

  it("adds nothing for an application without those fields", async () => {
    await openApplication({
      roleType: "eventFoxer",
      eventFoxerApplication: { bio: "Hi", specializations: [] },
    });

    for (const label of [
      "Business Name",
      "Contact Number",
      "Address",
      "TIN Number",
      "TIN Country",
      "Specializations",
      "Description",
      "Background Clearance",
    ]) {
      expect(screen.queryByText(label)).toBeNull();
    }
    expect(screen.getByText("Hi")).toBeTruthy();
  });
});
