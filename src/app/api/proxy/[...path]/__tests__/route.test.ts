import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

/** app#605: answers that can hold a private address are never cached. */

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

import { GET } from "../route";

const ask = async (headers: Record<string, string>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("{}", { headers })),
  );
  const res = await GET(
    new NextRequest("http://localhost/api/proxy/invitations/tok"),
    { params: Promise.resolve({ path: ["invitations", "tok"] }) },
  );
  return res.headers.get("cache-control");
};

afterEach(() => vi.unstubAllGlobals());

describe("the API proxy's cache header", () => {
  it("is private, no-store when the API sends none", async () => {
    expect(await ask({})).toBe("private, no-store");
  });

  it("is the API's own when it sends one", async () => {
    expect(await ask({ "cache-control": "public, max-age=60" })).toBe(
      "public, max-age=60",
    );
  });
});
