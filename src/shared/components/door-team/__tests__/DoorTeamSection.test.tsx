import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DoorTeamSection } from "../DoorTeamSection";

describe("DoorTeamSection", () => {
  it("lists each person with their part", () => {
    const { container } = render(
      <DoorTeamSection
        team={[
          { name: "Ana Cruz", photo: null, role: "owner" },
          { name: "Ben", photo: "https://img.test/b.jpg", role: "organizer" },
          { name: "Cai", photo: null, role: "check_in_helper" },
          { name: "Dee", photo: null, role: "venue_staff" },
        ]}
      />,
    );
    expect(screen.getByText("Who runs the door")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((r) => r.textContent)).toEqual([
      "AAna CruzHost",
      "BenOrganizer",
      "CCaiDoor helper",
      "DDeeVenue staff",
    ]);
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "https://img.test/b.jpg",
    );
  });

  it.each([[undefined], [null], [[]]])("shows nothing for %j", (team) => {
    const { container } = render(<DoorTeamSection team={team} />);
    expect(container).toBeEmptyDOMElement();
  });
});
