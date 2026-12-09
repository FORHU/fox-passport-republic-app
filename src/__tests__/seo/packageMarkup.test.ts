// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import EventJsonLd from "@/shared/components/seo/EventJsonLd";
import { toMetaDescription } from "@/shared/lib/seo";

/**
 * `/event/[id]` is an event template: a bookable package with no date of its
 * own, so its JSON-LD is a Product + Offer priced like the page
 * (`estimatedTotal`). Event and venue meta descriptions are plain text cut at
 * a whole word.
 */

type EventProps = Parameters<typeof EventJsonLd>[0]["event"];

/** The parsed @graph of the one JSON-LD block, or null when none renders. */
function graphOf(event: EventProps): Record<string, unknown>[] | null {
  const html = renderToStaticMarkup(createElement(EventJsonLd, { event }));
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  return match ? JSON.parse(match[1])["@graph"] : null;
}

const byType = (graph: Record<string, unknown>[], type: string) =>
  graph.find((node) => node["@type"] === type);

describe("EventJsonLd (package markup)", () => {
  it("marks a priced template up as a Product with an Offer", () => {
    const graph = graphOf({
      id: "e1",
      name: "Garden party",
      description: "Lunch for 20",
      estimatedTotal: 25000,
      images: [{ url: "https://cdn.test/a.jpg" }],
      owner: { id: "u1", name: "Ana" },
    });
    expect(graph).not.toBeNull();
    expect(byType(graph!, "Event")).toBeUndefined();

    expect(byType(graph!, "Product")).toMatchObject({
      name: "Garden party",
      description: "Lunch for 20",
      image: ["https://cdn.test/a.jpg"],
      offers: {
        "@type": "Offer",
        price: "25000",
        priceCurrency: "PHP",
        availability: "https://schema.org/InStock",
        seller: { "@id": expect.stringMatching(/\/foxer\/u1$/) },
      },
    });
    expect(byType(graph!, "Person")).toMatchObject({ name: "Ana" });
  });

  it("never treats publicOpenAt (booking opens) as a date", () => {
    const html = renderToStaticMarkup(
      createElement(EventJsonLd, {
        event: {
          id: "e1",
          name: "Party",
          estimatedTotal: 100,
          publicOpenAt: "2027-01-01T00:00:00Z",
        } as EventProps,
      }),
    );
    expect(html).not.toContain("startDate");
    expect(html).not.toContain("2027-01-01");
  });

  it("emits nothing for an unpriced template (a Product needs an offer)", () => {
    expect(graphOf({ id: "e1", name: "Party" })).toBeNull();
    expect(graphOf({ id: "e1", name: "Party", estimatedTotal: 0 })).toBeNull();
  });

  it("says SoldOut when every place is taken", () => {
    const graph = graphOf({
      id: "e1",
      name: "Party",
      estimatedTotal: 100,
      maxAttendees: 10,
      currentAttendees: 10,
    });
    expect(byType(graph!, "Product")).toMatchObject({
      offers: { availability: "https://schema.org/SoldOut" },
    });
  });
});

describe("toMetaDescription", () => {
  it("returns short plain text unchanged and empty input as empty", () => {
    expect(toMetaDescription("A quiet dinner.")).toBe("A quiet dinner.");
    expect(toMetaDescription(undefined)).toBe("");
    expect(toMetaDescription(null)).toBe("");
    expect(toMetaDescription("   ")).toBe("");
  });

  it("strips markdown and collapses whitespace", () => {
    const md =
      "## Rooftop **dinner**\n\n- Live _band_ and `DJ`\n- See [the menu](https://x.test/m)\n\n> ~~Not~~ included: ![a view](v.png)";
    expect(toMetaDescription(md)).toBe(
      "Rooftop dinner Live _band_ and DJ See the menu Not included: a view",
    );
  });

  it("keeps snake_case and emails intact", () => {
    expect(toMetaDescription("Email hello_team@fox.test")).toBe(
      "Email hello_team@fox.test",
    );
  });

  it("cuts long text at a whole word, within 156 characters", () => {
    const long = "word ".repeat(60) + "end";
    const out = toMetaDescription(long);
    expect(Array.from(out).length).toBeLessThanOrEqual(156);
    expect(out.endsWith("word…")).toBe(true);
  });

  it("drops trailing punctuation before the ellipsis", () => {
    const text = `${"a".repeat(150)}, and more words after the limit`;
    expect(toMetaDescription(text)).toBe(`${"a".repeat(150)}…`);
  });

  it("hard-cuts one very long word and never splits an emoji", () => {
    const out = toMetaDescription("🎉".repeat(200));
    expect(Array.from(out)).toHaveLength(156);
    expect(out.endsWith("🎉…")).toBe(true);
  });
});
