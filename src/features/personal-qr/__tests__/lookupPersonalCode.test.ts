import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/** app#510: asking the API who a code belongs to. */

const h = vi.hoisted(() => ({
  jar: new Map<string, string>(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (n: string) => ({ value: h.jar.get(n) }) }),
}));
vi.mock("@/shared/lib/config", () => ({
  config: { apiUrl: "http://api.test/api/v1" },
}));

import { lookupPersonalCode } from "@/features/personal-qr/api/lookupPersonalCode";

const CODE = "ab".repeat(16);
const fetchMock = vi.fn();

const reply = (status: number, body?: unknown) =>
  fetchMock.mockResolvedValue({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  });

beforeEach(() => {
  h.jar.clear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("lookupPersonalCode", () => {
  it("finds the name and photo, and asks for them fresh each time", async () => {
    reply(200, {
      success: true,
      data: { name: " Ada Reyes ", photo: "p.png" },
    });

    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "found",
      name: "Ada Reyes",
      photo: "p.png",
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`http://api.test/api/v1/personal-code/${CODE}`);
    expect(init.cache).toBe("no-store");
  });

  it("takes only the name and photo, whatever else the API sends", async () => {
    reply(200, {
      data: { name: "Ada", photo: null, email: "a@b.co", id: "u1" },
    });

    const found = await lookupPersonalCode(CODE);

    expect(found).toEqual({ status: "found", name: "Ada", photo: null });
  });

  it("is invalid for a code the API does not know, replaced or blocked", async () => {
    reply(404, { code: "PERSONAL_CODE_NOT_FOUND" });

    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "invalid",
    });
  });

  it("is invalid for a malformed code without asking the API", async () => {
    await expect(lookupPersonalCode("nope")).resolves.toEqual({
      status: "invalid",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is unavailable, not invalid, when the API can't be asked", async () => {
    reply(500);
    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "unavailable",
    });
    reply(429);
    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "unavailable",
    });
    fetchMock.mockRejectedValue(new Error("down"));
    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "unavailable",
    });
    reply(200, { data: {} });
    await expect(lookupPersonalCode(CODE)).resolves.toEqual({
      status: "unavailable",
    });
  });

  it("sends the session, so the API can apply blocks", async () => {
    h.jar.set("better-auth.session_token", "tok");
    reply(200, { data: { name: "Ada" } });

    await lookupPersonalCode(CODE);

    expect(fetchMock.mock.calls[0][1].headers.Cookie).toBe(
      "better-auth.session_token=tok",
    );
  });

  it("sends no cookie when signed out", async () => {
    reply(200, { data: { name: "Ada" } });

    await lookupPersonalCode(CODE);

    expect(fetchMock.mock.calls[0][1].headers.Cookie).toBeUndefined();
  });
});
