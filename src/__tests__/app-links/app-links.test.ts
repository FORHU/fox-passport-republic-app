import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as apple } from "@/app/.well-known/apple-app-site-association/route";
import { GET as android } from "@/app/.well-known/assetlinks.json/route";

const SHA = Array(32).fill("AB").join(":");

afterEach(() => vi.unstubAllEnvs());

describe("app link files", () => {
  it("are not published until the signing identity is set", () => {
    vi.stubEnv("ANDROID_APP_SHA256_FINGERPRINTS", "");
    vi.stubEnv("APPLE_TEAM_ID", "");
    expect(android().status).toBe(404);
    expect(apple().status).toBe(404);
  });

  it("lists every valid Android fingerprint and drops the rest", async () => {
    vi.stubEnv("ANDROID_APP_SHA256_FINGERPRINTS", `${SHA.toLowerCase()}, nope`);
    const [link] = await android().json();
    expect(link.target.package_name).toBe("com.forhu.foxpassport");
    expect(link.target.sha256_cert_fingerprints).toEqual([SHA]);
  });

  it("opens only invitation links on iOS", async () => {
    vi.stubEnv("APPLE_TEAM_ID", "ABCDE12345");
    const body = await apple().json();
    expect(body.applinks.details[0]).toEqual({
      appIDs: ["ABCDE12345.com.foxpassport.app"],
      components: [{ "/": "/invite/*" }],
    });
  });
});
