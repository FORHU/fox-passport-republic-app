import React from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import WaitlistButton from "../WaitlistButton";
import WaitlistPageClient from "../WaitlistPageClient";

const h = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
  openLogin: vi.fn(),
  id: "citizen",
  authLoading: false,
  templateId: "",
}));
vi.mock("@/shared/lib/axios", () => ({ default: h }));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ templateId: h.templateId }),
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (select = (state: unknown) => state) =>
    select({
      isAuthenticated: !!h.id,
      isLoading: h.authLoading,
      user: { id: h.id },
      openLogin: h.openLogin,
    }),
}));

const result = (joined: boolean) => ({
  data: {
    data: {
      isOnWaitlist: joined,
      entryId: joined ? "entry-1" : null,
      totalWaiting: 1,
      position: joined ? 1 : null,
    },
  },
});

function mount(
  component: React.ReactNode = <WaitlistButton templateId="full" />,
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>{component}</QueryClientProvider>,
  );
  return (next: React.ReactNode = component) =>
    view.rerender(
      <QueryClientProvider client={client}>{next}</QueryClientProvider>,
    );
}

beforeEach(() => {
  vi.resetAllMocks();
  h.id = "citizen";
  h.authLoading = false;
  h.templateId = "";
});

const membership = (id: string, name = "Garden Dinner") => ({
  id: `entry-${id}`,
  templateId: id,
  createdAt: "2026-12-15T00:00:00.000Z",
  template: {
    id,
    name,
    description: "A dinner in the garden.",
    category: "Dining",
    targetCity: "Singapore",
    targetState: null,
    targetCountry: "Singapore",
    images: [],
    place: null,
  },
});

it("shows the signed-in member's empty state without claim actions", async () => {
  h.get.mockResolvedValue({ data: { data: [] } });
  mount(<WaitlistPageClient />);
  expect(
    await screen.findByText("You haven’t joined a waitlist yet."),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Browse packages" })).toHaveAttribute(
    "href",
    "/packages",
  );
  expect(h.get).toHaveBeenCalledWith("/waitlist/me");
  expect(h.post).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: /claim/i })).toBeNull();
});

it("shows a loading state while the personal list is being fetched", () => {
  h.get.mockReturnValue(new Promise(() => {}));
  mount(<WaitlistPageClient />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading your waitlist");
});

it("loads memberships, leaves by entry id, and refreshes the dashboard", async () => {
  h.get
    .mockResolvedValueOnce({ data: { data: [membership("template-1")] } })
    .mockResolvedValueOnce({ data: { data: [] } });
  h.delete.mockResolvedValue({});
  mount(<WaitlistPageClient />);

  expect(
    await screen.findByRole("heading", { name: "Garden Dinner" }),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Garden Dinner" })).toHaveAttribute(
    "href",
    "/booking/config?templateId=template-1",
  );
  expect(screen.getByText("Singapore, Singapore")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /claim/i })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Leave waitlist" }));
  expect(
    await screen.findByText("You haven’t joined a waitlist yet."),
  ).toBeTruthy();
  expect(h.delete).toHaveBeenCalledWith("/waitlist/entry-template-1");
  expect(h.get).toHaveBeenCalledTimes(2);
});

it("recovers from a failed dashboard request", async () => {
  h.get
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ data: { data: [membership("template-1")] } });
  mount(<WaitlistPageClient />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "We couldn’t load your waitlist.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("heading", { name: "Garden Dinner" }),
  ).toBeTruthy();
});

it("keeps account memberships isolated when the signed-in user changes", async () => {
  h.get
    .mockResolvedValueOnce({
      data: { data: [membership("account-a", "Account A package")] },
    })
    .mockResolvedValueOnce({
      data: { data: [membership("account-b", "Account B package")] },
    });
  const rerender = mount(<WaitlistPageClient />);

  expect(
    await screen.findByRole("heading", { name: "Account A package" }),
  ).toBeTruthy();
  h.id = "account-b";
  rerender(<WaitlistPageClient />);
  expect(
    screen.queryByRole("heading", { name: "Account A package" }),
  ).toBeNull();
  expect(
    await screen.findByRole("heading", { name: "Account B package" }),
  ).toBeTruthy();
});

it("does not request a personal list for signed-out visitors", () => {
  h.id = "";
  mount(<WaitlistPageClient />);
  fireEvent.click(
    screen.getByRole("button", { name: "Sign in to view your waitlist" }),
  );
  expect(h.openLogin).toHaveBeenCalledOnce();
  expect(h.get).not.toHaveBeenCalled();
});

it("requires login before joining", () => {
  h.id = "";
  mount();
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
  expect(h.openLogin).toHaveBeenCalledOnce();
  expect(h.get).not.toHaveBeenCalled();
});

it("checks the template, prevents duplicate joins, then leaves by entry id", async () => {
  h.get
    .mockResolvedValueOnce(result(false))
    .mockResolvedValueOnce(result(true))
    .mockResolvedValue(result(false));
  let finish!: () => void;
  h.post.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  h.delete.mockResolvedValue({});
  mount();
  expect(screen.getByRole("status")).toHaveTextContent("Checking");
  fireEvent.click(await screen.findByText("Join Waitlist"));
  const joining = await screen.findByRole("button", { name: /Joining/ });
  expect(joining).toBeDisabled();
  fireEvent.click(joining);
  expect(h.post).toHaveBeenCalledTimes(1);
  expect(h.post).toHaveBeenCalledWith("/waitlist", { templateId: "full" });
  finish();
  fireEvent.click(await screen.findByText("Leave Waitlist"));
  await screen.findByText("Join Waitlist");
  expect(h.delete).toHaveBeenCalledWith("/waitlist/entry-1");
  expect(h.get).toHaveBeenCalledTimes(3);
  expect(h.get).toHaveBeenCalledWith("/waitlist", {
    params: { templateId: "full" },
  });
});

it("recovers from a failed status check and isolates accounts", async () => {
  h.get
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(result(true))
    .mockResolvedValue(result(false));
  const rerender = mount();
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText("Leave Waitlist");
  h.id = "different";
  rerender(<WaitlistButton templateId="full" />);
  expect(screen.queryByText("Leave Waitlist")).toBeNull();
  await screen.findByText("Join Waitlist");
});

it("does not report a failed join as a booking or membership", async () => {
  h.get.mockResolvedValue(result(false));
  h.post.mockRejectedValue(new Error("offline"));
  mount();
  fireEvent.click(await screen.findByText("Join Waitlist"));
  await screen.findByRole("alert");
  expect(screen.getByText("Join Waitlist")).toBeEnabled();
});
