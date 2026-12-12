import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/** app#510: the route itself. */

const h = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("@/features/personal-qr/api/lookupPersonalCode", () => ({
  lookupPersonalCode: h.lookup,
}));

import PersonalQrPage, { metadata, dynamic } from "../page";

describe("/u/<code>", () => {
  it("looks the code in the link up and shows who it is", async () => {
    h.lookup.mockResolvedValue({ status: "found", name: "Ada", photo: null });

    render(await PersonalQrPage({ params: Promise.resolve({ code: "c1" }) }));

    expect(h.lookup).toHaveBeenCalledWith("c1");
    expect(screen.getByRole("heading", { name: "Ada" })).toBeInTheDocument();
  });

  it("is public, never cached, never indexed, and keeps the code from the Referer", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(metadata.referrer).toBe("no-referrer");
  });
});
