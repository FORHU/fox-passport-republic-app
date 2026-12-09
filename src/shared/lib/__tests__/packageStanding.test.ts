import { describe, it, expect } from "vitest";
import {
  acceptedCount,
  allAccepted,
  daysLeft,
  daysLeftText,
  isWaiting,
  linesToSwap,
  packageStage,
  packageStandingFromTemplate,
  packageStatusLine,
  requiredCount,
  waitingLines,
  type PackageStanding,
} from "@/shared/lib/packageStanding";

/**
 * Where an Event Foxer's package stands (web parity with mobile#509,
 * `package_standing.dart`): read from an event-template row, a required line
 * must be accepted before the package can be sent for review (api#469).
 */

const NOW = new Date("2026-12-04T12:00:00.000Z");
const hoursAgo = (h: number) =>
  new Date(NOW.getTime() - h * 60 * 60 * 1000).toISOString();

const asset = (
  matchRequestStatus: string | null,
  extra: Record<string, unknown> = {},
) => ({
  id: `ta-${Math.random()}`,
  matched: true,
  matchRequestStatus,
  requestedAt: hoursAgo(1),
  asset: { name: "Speakers", ownerId: "gear-owner" },
  ...extra,
});

const standing = (row: Record<string, unknown>): PackageStanding => {
  const p = packageStandingFromTemplate({ status: "draft", ...row });
  if (!p) throw new Error("not a template");
  return p;
};

describe("packageStandingFromTemplate", () => {
  it("is null for anything but a template row", () => {
    expect(packageStandingFromTemplate(null)).toBeNull();
    expect(packageStandingFromTemplate([])).toBeNull();
    expect(packageStandingFromTemplate("t1")).toBeNull();
  });

  it("reads venues, gear and services with their Supplier", () => {
    const p = standing({
      templateVenues: [
        {
          matched: true,
          matchRequestStatus: "accepted",
          venue: { name: " Sky Hall ", mayorId: "mayor" },
        },
      ],
      templateAssets: [asset("pending")],
      templateServices: [
        {
          matched: true,
          matchRequestStatus: "declined",
          declineReason: "too_far",
          declineNote: " Too far ",
          service: { name: "DJ", ownerId: "dj" },
        },
      ],
    });
    expect(
      p.lines.map((l) => [l.kind, l.name, l.supplierId, l.answer]),
    ).toEqual([
      ["venue", "Sky Hall", "mayor", "accepted"],
      ["gear", "Speakers", "gear-owner", "waiting"],
      ["service", "DJ", "dj", "declined"],
    ]);
    expect(p.lines[2]).toMatchObject({
      declineReason: "too_far",
      declineNote: "Too far",
    });
  });

  it("counts a line that wasn't an invite as accepted, whatever its status says", () => {
    const p = standing({
      templateAssets: [
        asset("declined", { matched: false, declineReason: "too_far" }),
      ],
    });
    expect(p.lines[0]).toMatchObject({
      answer: "accepted",
      declineReason: null,
      requestedAt: null,
    });
  });

  it("counts secured (booked) as accepted and an unknown status as other", () => {
    const p = standing({ templateAssets: [asset("secured"), asset(null)] });
    expect(p.lines.map((l) => l.answer)).toEqual(["accepted", "other"]);
  });

  it("defaults the status to draft and reads the admin's rejection reason", () => {
    expect(packageStandingFromTemplate({})?.status).toBe("draft");
    expect(
      standing({ status: "rejected", rejectionReason: "Blurry photos" })
        .rejectionReason,
    ).toBe("Blurry photos");
  });
});

describe("counts and stage", () => {
  it("leaves optional lines out of what is needed to publish", () => {
    const p = standing({
      templateAssets: [
        asset("accepted"),
        asset("declined", { isOptional: true }),
        asset("pending", { isOptional: true }),
      ],
    });
    expect(requiredCount(p)).toBe(1);
    expect(acceptedCount(p)).toBe(1);
    expect(linesToSwap(p)).toHaveLength(0);
    expect(waitingLines(p)).toHaveLength(0);
    expect(allAccepted(p)).toBe(true);
    expect(packageStage(p)).toBe("ready");
  });

  it("is building while a required Supplier is waiting, declined or expired", () => {
    for (const status of ["pending", "declined", "expired"]) {
      const p = standing({
        templateAssets: [asset("accepted"), asset(status)],
      });
      expect(packageStage(p)).toBe("building");
    }
  });

  it("is building, not ready, with no lines at all", () => {
    const p = standing({});
    expect(allAccepted(p)).toBe(false);
    expect(packageStage(p)).toBe("building");
    expect(isWaiting(p)).toBe(false);
  });

  it("follows the template's status once sent", () => {
    const stages = ["pending", "published", "rejected", "archived"].map(
      (status) =>
        packageStage(standing({ status, templateAssets: [asset("accepted")] })),
    );
    expect(stages).toEqual(["inReview", "live", "rejected", "archived"]);
  });

  it("is waiting on someone while building with lines, ready, or in review", () => {
    expect(isWaiting(standing({ templateAssets: [asset("pending")] }))).toBe(
      true,
    );
    expect(isWaiting(standing({ templateAssets: [asset("accepted")] }))).toBe(
      true,
    );
    expect(
      isWaiting(
        standing({ status: "pending", templateAssets: [asset("accepted")] }),
      ),
    ).toBe(true);
    expect(
      isWaiting(
        standing({ status: "published", templateAssets: [asset("accepted")] }),
      ),
    ).toBe(false);
  });
});

describe("daysLeft", () => {
  const line = (requestedAt: string, status = "pending") =>
    standing({ templateAssets: [asset(status, { requestedAt })] }).lines[0];

  it("counts whole days left of the 3 to answer", () => {
    expect(daysLeft(line(hoursAgo(1)), NOW)).toBe(2);
    expect(daysLeft(line(hoursAgo(25)), NOW)).toBe(1);
  });

  it("is 0 on the last day and once the time is up, before the sweep marks it expired", () => {
    expect(daysLeft(line(hoursAgo(60)), NOW)).toBe(0);
    expect(daysLeft(line(hoursAgo(80)), NOW)).toBe(0);
  });

  it("is null when not waiting or the request time is unknown", () => {
    expect(daysLeft(line(hoursAgo(1), "accepted"), NOW)).toBeNull();
    expect(daysLeft(line("not a date"), NOW)).toBeNull();
  });

  it("says it in words", () => {
    expect(daysLeftText(2)).toBe("2 days left to answer");
    expect(daysLeftText(1)).toBe("1 day left to answer");
    expect(daysLeftText(0)).toBe("Last day to answer");
    expect(daysLeftText(null)).toBeNull();
  });
});

describe("packageStatusLine", () => {
  it("counts agreed, declined, expired and waiting, red when one declined", () => {
    const p = standing({
      templateAssets: [
        asset("accepted"),
        asset("accepted"),
        asset("declined"),
        asset("expired"),
        asset("pending"),
      ],
    });
    expect(packageStatusLine(p)).toEqual({
      text: "2 of 5 Suppliers agreed · 1 declined · 1 didn't answer · 1 waiting",
      tone: "danger",
    });
  });

  it("is amber when one expired or is still deciding", () => {
    expect(
      packageStatusLine(standing({ templateAssets: [asset("expired")] }))?.tone,
    ).toBe("warning");
    expect(
      packageStatusLine(standing({ templateAssets: [asset("pending")] }))?.tone,
    ).toBe("warning");
  });

  it("says what comes next at each stage", () => {
    const lines = [
      standing({}),
      standing({ templateAssets: [asset("accepted")] }),
      standing({ status: "pending", templateAssets: [asset("accepted")] }),
      standing({
        status: "published",
        templateAssets: [asset("accepted"), asset("accepted")],
      }),
      standing({ status: "published", templateAssets: [asset("accepted")] }),
      standing({ status: "rejected" }),
      standing({ status: "archived" }),
    ].map((p) => packageStatusLine(p)?.text ?? null);
    expect(lines).toEqual([
      "No Suppliers added yet",
      "Every Supplier agreed · ready to send for review",
      "Sent · the admin is checking it",
      "2 Suppliers agreed · live for guests",
      "1 Supplier agreed · live for guests",
      "Not approved · edit it and send it again",
      null,
    ]);
  });
});
