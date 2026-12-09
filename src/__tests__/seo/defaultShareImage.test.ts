// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from "vitest";
import { DEFAULT_SHARE_IMAGE } from "@/shared/lib/seo";

/**
 * app#508: Next.js merges metadata shallowly, so a page that sets its own
 * `openGraph` or `twitter` replaces the layout's, image included. Category,
 * Foxer and citizen pages must list the default share card themselves when
 * they have no image of their own.
 */

const data = vi.hoisted(() => ({
  getCategoryBySlug: vi.fn(),
  getEventsByCategory: vi.fn(),
  getTrendingEventsByCategory: vi.fn(),
  getFoxerById: vi.fn(),
  publicServerFetch: vi.fn(),
}));

vi.mock("@/shared/lib/server/data", () => data);
vi.mock("@/features/category/components/CategoryDetailClient", () => ({
  default: () => null,
}));
vi.mock("@/features/match/components/FoxerProfile", () => ({
  default: () => null,
}));
vi.mock("@/shared/components/seo/FoxerJsonLd", () => ({
  default: () => null,
}));
vi.mock("@/app/user/[id]/PublicCitizenProfileClient", () => ({
  default: () => null,
}));

const params = (id: string) => ({ params: Promise.resolve({ id }) });

const images = (v: unknown) =>
  (v as { images?: unknown } | null | undefined)?.images;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("category page share image", () => {
  it("lists the default share card for Open Graph and X", async () => {
    data.getCategoryBySlug.mockResolvedValue({ slug: "wedding" });
    const { generateMetadata } = await import("@/app/categories/[id]/page");
    const meta = await generateMetadata(params("wedding"));
    expect(images(meta.openGraph)).toEqual([DEFAULT_SHARE_IMAGE]);
    expect(images(meta.twitter)).toEqual([DEFAULT_SHARE_IMAGE]);
  });
});

describe("Foxer page share image", () => {
  it("uses the default share card when the Foxer has no photo", async () => {
    data.getFoxerById.mockResolvedValue({
      name: "Ana",
      roleType: ["venueFoxer"],
      imgId: null,
    });
    const { generateMetadata } = await import("@/app/foxer/[id]/page");
    const meta = await generateMetadata(params("f1"));
    expect(images(meta.openGraph)).toEqual([DEFAULT_SHARE_IMAGE]);
    expect(images(meta.twitter)).toEqual([DEFAULT_SHARE_IMAGE]);
  });

  it("uses the Foxer's photo when there is one", async () => {
    data.getFoxerById.mockResolvedValue({
      name: "Ana",
      roleType: ["venueFoxer"],
      imgId: "https://cdn.test/ana.jpg",
    });
    const { generateMetadata } = await import("@/app/foxer/[id]/page");
    const meta = await generateMetadata(params("f1"));
    expect(images(meta.openGraph)).toEqual(["https://cdn.test/ana.jpg"]);
    expect(images(meta.twitter)).toEqual(["https://cdn.test/ana.jpg"]);
  });
});

describe("citizen page share image", () => {
  it("lists the default share card for Open Graph", async () => {
    data.publicServerFetch.mockResolvedValue({ data: { name: "Ben" } });
    const { generateMetadata } = await import("@/app/user/[id]/page");
    const meta = await generateMetadata(params("u1"));
    expect(images(meta.openGraph)).toEqual([DEFAULT_SHARE_IMAGE]);
  });
});
