import { describe, expect, it } from "vitest";

import { INVENTORY_RATE_MAP, inventoryUnitFor } from "../listingBuilderData";

/** "Flat Rate" is one price whatever the quantity (api#859). */
describe("gear units", () => {
  it("saves Flat Rate as the flat rate, and Per Item / Event per unit", () => {
    expect(INVENTORY_RATE_MAP["Flat Rate"]).toBe("flat");
    expect(INVENTORY_RATE_MAP["Per Item / Event"]).toBe("one_time");
  });

  it("shows each stored rate with its own label", () => {
    expect(inventoryUnitFor("flat")).toBe("Flat Rate");
    // Gear saved as Flat Rate before api#859 was stored per unit.
    expect(inventoryUnitFor("one_time")).toBe("Per Item / Event");
    expect(inventoryUnitFor("daily")).toBe("Per Item / Day");
  });
});
