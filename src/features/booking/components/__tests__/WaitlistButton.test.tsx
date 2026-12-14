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

function mount(component = <WaitlistButton templateId="full" />) {
  const client = new QueryClient();
  const tree = () => (
    <QueryClientProvider client={client}>{component}</QueryClientProvider>
  );
  const view = render(tree());
  return () =>
    view.rerender(
      <QueryClientProvider client={client}>
        <WaitlistButton templateId="full" />
      </QueryClientProvider>,
    );
}

beforeEach(() => {
  vi.resetAllMocks();
  h.id = "citizen";
  h.templateId = "";
});

it("shows an actionable empty page without calling personal list or claim APIs", () => {
  mount(<WaitlistPageClient />);
  expect(screen.getByRole("link", { name: "Browse packages" })).toHaveAttribute(
    "href",
    "/packages",
  );
  expect(h.get).not.toHaveBeenCalled();
  expect(h.post).not.toHaveBeenCalled();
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
  rerender();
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
