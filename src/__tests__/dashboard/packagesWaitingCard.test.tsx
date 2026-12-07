import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { PackagesWaitingCard } from "@/features/dashboard/components/PackagesWaitingCard";

/**
 * "Packages waiting" on the Creator Studio home (mobile#509 parity): one row
 * per package waiting on a Supplier or the admin, or ready to send; nothing
 * at all when there is none.
 */

const hostData = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock("@/features/dashboard/hooks/useHostData", () => ({
  useHostData: () => ({ data: hostData.rows, total: hostData.rows.length }),
}));

const line = (matchRequestStatus: string, name: string) => ({
  matched: true,
  matchRequestStatus,
  asset: { name, ownerId: "owner" },
});

const pkg = (id: string, status: string, lines: unknown[]) => ({
  id,
  name: `Package ${id}`,
  status,
  templateAssets: lines,
});

beforeEach(() => {
  hostData.rows = [];
});

describe("PackagesWaitingCard", () => {
  it("renders nothing when no package is waiting", () => {
    hostData.rows = [
      pkg("live", "published", [line("accepted", "Speakers")]),
      pkg("empty", "draft", []),
    ];
    const { container } = render(<PackagesWaitingCard />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says what each package is waiting on, linking to its status", () => {
    hostData.rows = [
      pkg("a", "draft", [line("declined", "Stage")]),
      pkg("b", "draft", [line("pending", "Speakers")]),
      pkg("c", "draft", [line("accepted", "Lights")]),
    ];
    render(<PackagesWaitingCard />);

    expect(screen.getByText("Package a: replace Stage")).toHaveClass(
      "text-red-400",
    );
    expect(
      screen.getByText("Package b: waiting for Speakers"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Package c is ready to send for review"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Package a/ })).toHaveAttribute(
      "href",
      "/creator-dashboard/events/a/status",
    );
  });

  it("shows three and counts the rest", () => {
    hostData.rows = ["a", "b", "c", "d", "e"].map((id) =>
      pkg(id, "pending", [line("accepted", "Lights")]),
    );
    render(<PackagesWaitingCard />);
    expect(screen.getAllByText(/waiting for the admin/)).toHaveLength(3);
    expect(
      screen.getByText("and 2 more packages are waiting"),
    ).toBeInTheDocument();
  });
});
