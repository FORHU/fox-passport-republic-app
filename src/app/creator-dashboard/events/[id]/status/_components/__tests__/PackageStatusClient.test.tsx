import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import PackageStatusClient from "../PackageStatusClient";

/**
 * The package status page (web parity with mobile#509): each required
 * Supplier's answer, the optional ones, then Send for review → Admin review
 * → Live. Send for review shows only when every required Supplier accepted,
 * and the API's refusal is shown as sent.
 */

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/features/dashboard/components/DashboardHeader", () => ({
  DashboardHeader: () => null,
}));

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: http }));

import { toast } from "sonner";

const asked = new Date(Date.now() - 60 * 60 * 1000).toISOString();

const template = (overrides: Record<string, unknown> = {}) => ({
  id: "t1",
  name: "Fiesta Birthday",
  status: "draft",
  templateVenues: [
    {
      id: "tv1",
      matched: true,
      matchRequestStatus: "accepted",
      venue: { name: "Sky Hall", mayorId: "mayor" },
    },
  ],
  templateAssets: [
    {
      id: "ta1",
      matched: true,
      matchRequestStatus: "declined",
      declineReason: "price_too_low",
      declineNote: "Below my rate",
      asset: { name: "Speakers", ownerId: "gear-owner" },
    },
  ],
  templateServices: [
    {
      id: "ts1",
      matched: true,
      matchRequestStatus: "pending",
      requestedAt: asked,
      isOptional: true,
      service: { name: "DJ", ownerId: "dj" },
    },
  ],
  ...overrides,
});

const open = (row: Record<string, unknown>) => {
  http.get.mockResolvedValue({ data: { template: row } });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(PackageStatusClient, { id: "t1" }),
    ),
  );
};

beforeEach(() => vi.clearAllMocks());

describe("PackageStatusClient", () => {
  it("lists each Supplier's answer, the decline reason and the optional line", async () => {
    open(template());

    expect(
      await screen.findByText("1 Supplier to replace"),
    ).toBeInTheDocument();
    expect(http.get).toHaveBeenCalledWith("/event-templates/t1");
    expect(screen.getByText("Accepted")).toBeInTheDocument();
    expect(screen.getByText("Declined")).toBeInTheDocument();
    expect(screen.getByText(/Price too low/)).toBeInTheDocument();
    expect(screen.getByText("Below my rate")).toBeInTheDocument();
    expect(
      screen.getByText("Waiting · 2 days left to answer"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Optional, not needed to publish/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Send for review" }),
    ).not.toBeInTheDocument();
  });

  it("offers a message to a Supplier who hasn't accepted", async () => {
    open(template());
    const links = await screen.findAllByRole("link", { name: /Message/ });
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      "/messages?userId=gear-owner&contextType=match_request&contextId=ta1",
      "/messages?userId=dj&contextType=match_request&contextId=ts1",
    ]);
  });

  it("sends a ready package for review", async () => {
    open(template({ templateAssets: [] }));
    http.post.mockResolvedValue({ data: {} });

    fireEvent.click(
      await screen.findByRole("button", { name: "Send for review" }),
    );

    await waitFor(() =>
      expect(http.post).toHaveBeenCalledWith("/event-templates/t1/submit"),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Sent for review"),
    );
  });

  it("shows the API's refusal as sent", async () => {
    open(template({ templateAssets: [] }));
    http.post.mockRejectedValue({
      response: {
        status: 409,
        data: {
          code: "SUPPLIERS_NOT_READY",
          message:
            "Waiting on Sky Hall. Every required Supplier must accept before review.",
        },
      },
    });

    fireEvent.click(
      await screen.findByRole("button", { name: "Send for review" }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Waiting on Sky Hall. Every required Supplier must accept before review.",
      ),
    );
  });

  it("shows the admin's reason on a rejected package", async () => {
    open(template({ status: "rejected", rejectionReason: "Blurry photos" }));
    expect(await screen.findByText("Blurry photos")).toBeInTheDocument();
    expect(screen.getByText("Edit it and send it again")).toBeInTheDocument();
  });

  it("says so when the package can't be loaded", async () => {
    http.get.mockRejectedValue({ response: { status: 404 } });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(PackageStatusClient, { id: "t1" }),
      ),
    );
    expect(
      await screen.findByText("We could not load this package."),
    ).toBeInTheDocument();
  });
});
