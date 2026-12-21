import { describe, expect, it } from "vitest";
import { withdrawnPackageItems } from "./supplierWithdrawal";

describe("withdrawnPackageItems", () => {
  it("marks withdrawn venue and required package lines as booking blockers", () => {
    expect(
      withdrawnPackageItems({
        templateVenues: [
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            venue: { name: "Garden venue" },
          },
        ],
        templateServices: [
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            isOptional: false,
            service: { name: "Photography" },
          },
        ],
        templateAssets: [
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            isOptional: false,
            asset: { name: "Sound system" },
          },
        ],
      }),
    ).toEqual([
      { name: "Garden venue", required: true },
      { name: "Photography", required: true },
      { name: "Sound system", required: true },
    ]);
  });

  it("does not block booking when only optional services or assets withdrew", () => {
    expect(
      withdrawnPackageItems({
        templateServices: [
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            isOptional: true,
            service: { name: "DJ" },
          },
        ],
        templateAssets: [
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            isOptional: true,
            asset: { name: "Projector" },
          },
        ],
      }),
    ).toEqual([
      { name: "DJ", required: false },
      { name: "Projector", required: false },
    ]);
  });

  it("ignores active lines and returns safe names for withdrawn lines", () => {
    expect(
      withdrawnPackageItems({
        templateAssets: [
          { supplierWithdrawnAt: null, isOptional: false },
          {
            supplierWithdrawnAt: "2026-12-18T10:00:00.000Z",
            isOptional: false,
          },
        ],
      }),
    ).toEqual([{ name: "Gear", required: true }]);
  });
});
