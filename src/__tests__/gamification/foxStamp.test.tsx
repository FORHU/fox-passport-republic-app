import "@testing-library/jest-dom";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import FoxStamp, {
  estimateWidth,
  formatStampDate,
} from "@/shared/components/FoxStamp/FoxStamp";

describe("the fox stamp (app#457)", () => {
  it("shows the place and the date in its band", () => {
    render(<FoxStamp placeName="Casa Verde" detail="02 DEC 2026" />);
    expect(screen.getByText("CASA VERDE")).toBeInTheDocument();
    expect(screen.getByText("02 DEC 2026")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Passport stamp, Casa Verde, 02 DEC 2026",
      }),
    ).toBeInTheDocument();
  });

  it("fits a long place name into the band", () => {
    const long = "The Grand Seaside Pavilion and Garden Resort of Batangas";
    render(<FoxStamp placeName={long} detail="02 DEC 2026" />);
    const text = screen.getByText(long.toUpperCase());
    expect(text).toHaveAttribute("textLength", "286");
    expect(text).toHaveAttribute("lengthAdjust", "spacingAndGlyphs");
  });

  it("sizes a 20-odd-letter name for the widest font (app#495)", () => {
    // Both overflowed the band on dev, drawn in Arial Black at size 21.
    for (const place of ["Casa Veranda Tagaytay", "Orchid Heritage Garden"]) {
      const { unmount } = render(
        <FoxStamp placeName={place} detail="Tagaytay" />,
      );
      const name = place.toUpperCase();
      const text = screen.getByText(name);
      const size = Number(text.getAttribute("font-size"));
      expect(size).toBeLessThan(21);
      expect(estimateWidth(name, size)).toBeLessThanOrEqual(286);
      expect(text).not.toHaveAttribute("textLength");
      unmount();
    }
  });

  it("gives wide letters less room than narrow ones (app#495)", () => {
    // The estimate's own scale: an "M" or "W" is far wider than an "I".
    expect(estimateWidth("WWWW", 20)).toBeGreaterThan(
      estimateWidth("IIII", 20) * 2,
    );
    // 16 W's measured ~352 units at size 21 in Chromium: too wide.
    expect(estimateWidth("W".repeat(16), 21)).toBeGreaterThan(286);
  });

  it("leaves a short name its natural width", () => {
    render(<FoxStamp placeName="Loft" detail="02 DEC 2026" />);
    expect(screen.getByText("LOFT")).not.toHaveAttribute("textLength");
  });

  it("gives each stamp its own ink filter", () => {
    const { container } = render(
      <>
        <FoxStamp placeName="A" />
        <FoxStamp placeName="B" />
      </>,
    );
    const ids = [...container.querySelectorAll("filter")].map((f) => f.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("formats the date line", () => {
    expect(formatStampDate("2026-12-02T10:00:00Z")).toBe("02 DEC 2026");
    expect(formatStampDate("not a date")).toBe("");
  });
});
