import "@testing-library/jest-dom";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PersonalQrCard } from "@/features/personal-qr/components/PersonalQrCard";

/** app#510: what the page shows for each answer. */

describe("PersonalQrCard", () => {
  it("shows the name and photo, and nothing else about the person", () => {
    const { container } = render(
      <PersonalQrCard
        lookup={{
          status: "found",
          name: "Ada Reyes",
          photo: "https://x.test/a.png",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Ada Reyes" }),
    ).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "https://x.test/a.png",
    );
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
    // The only link goes home, not to the person.
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/");
  });

  it("shows an initial when there is no photo", () => {
    const { container } = render(
      <PersonalQrCard lookup={{ status: "found", name: "ada", photo: null }} />,
    );

    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("says one plain thing for a code that isn't valid", () => {
    render(<PersonalQrCard lookup={{ status: "invalid" }} />);

    expect(
      screen.getByRole("heading", { name: "This code isn't valid" }),
    ).toBeInTheDocument();
  });

  it("says it can't check, without calling the code invalid", () => {
    render(<PersonalQrCard lookup={{ status: "unavailable" }} />);

    expect(
      screen.getByRole("heading", {
        name: "We can't check this code right now",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/isn't valid/)).not.toBeInTheDocument();
  });
});
