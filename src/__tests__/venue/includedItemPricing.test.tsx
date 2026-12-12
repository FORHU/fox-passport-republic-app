import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useVenueBuilderStore } from "@/features/venue/store/useVenueBuilderStore";
import { FeatureDropZone } from "@/features/venue/components/venue-builder/FeatureDropZone";

// api#495: an Included item has no price and can't also be an add-on.
const projector = {
  id: "tech-projector",
  name: "Projector",
  value: 1200,
  icon: "videocam",
  desc: "",
  category: "tech",
};

const state = () => useVenueBuilderStore.getState();

describe("Included items vs add-ons (api#495)", () => {
  beforeEach(() => {
    state().reset();
  });

  it("clears the price when an item is marked Included", () => {
    state().addIncludedItem(projector);
    expect(state().includedItems).toEqual([{ ...projector, value: 0 }]);
  });

  it("moves an add-on to Included instead of keeping it in both", () => {
    state().addAddonItem(projector);
    state().addIncludedItem(projector);
    expect(state().addonItems).toHaveLength(0);
    expect(state().includedItems[0].value).toBe(0);
  });

  it("moves an Included item to the add-ons, where it can be priced again", () => {
    state().addIncludedItem(projector);
    state().addAddonItem(projector);
    expect(state().includedItems).toHaveLength(0);
    state().updateAddonItem(projector.id, { value: 900 });
    expect(state().addonItems[0].value).toBe(900);
  });

  it("treats the same name with another id as the same item", () => {
    state().addAddonItem(projector);
    state().addIncludedItem({
      ...projector,
      id: "custom-1",
      name: " projector ",
    });
    expect(state().addonItems).toHaveLength(0);
    expect(state().includedItems).toHaveLength(1);
  });

  it("ignores a price set on an Included item", () => {
    state().addIncludedItem(projector);
    state().updateIncludedItem(projector.id, { value: 500 });
    expect(state().includedItems[0].value).toBe(0);
  });
});

describe("FeatureDropZone price field", () => {
  const props = {
    isDragOver: false,
    onDragOver: vi.fn(),
    onDragLeave: vi.fn(),
    onDrop: vi.fn(),
    onRemoveItem: vi.fn(),
  };

  it("shows no price and no price input for Included items", () => {
    const onUpdateItem = vi.fn();
    render(
      <FeatureDropZone
        {...props}
        type="included"
        items={[{ ...projector, value: 0 }]}
        onUpdateItem={onUpdateItem}
      />,
    );
    expect(screen.getByText("Included")).toBeTruthy();
    fireEvent.click(screen.getByTitle("Edit item name"));
    expect(screen.queryByPlaceholderText("Price")).toBeNull();
    fireEvent.click(screen.getByText("Save"));
    expect(onUpdateItem).toHaveBeenCalledWith(projector.id, {
      name: "Projector",
      value: 0,
    });
  });

  it("keeps the price input for add-ons", () => {
    render(<FeatureDropZone {...props} type="addon" items={[projector]} />);
    fireEvent.click(screen.getByTitle("Edit item name and price"));
    expect(screen.getByPlaceholderText("Price")).toBeTruthy();
  });
});
