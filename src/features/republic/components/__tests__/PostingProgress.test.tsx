import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PostingProgress } from "../PostingProgress";

/** The Posting bar's states, as mobile#497 shows them. */

describe("PostingProgress", () => {
  it("shows how much a file has uploaded", () => {
    render(<PostingProgress state="uploading" progress={0.475} />);
    expect(screen.getByText("Uploading… 48%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "48",
    );
  });

  it("shows Posting with its percentage while the post is sent", () => {
    render(<PostingProgress state="posting" progress={0.95} />);
    expect(screen.getByText("Posting… 95%")).toBeInTheDocument();
  });

  it("has no number to show for a text-only post", () => {
    render(<PostingProgress state="posting" progress={null} />);
    expect(screen.getByText("Posting…")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).not.toHaveAttribute(
      "aria-valuenow",
    );
  });

  it("is full once the post is up", () => {
    render(<PostingProgress state="posted" progress={0.95} />);
    expect(screen.getByText("Posted.")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
  });

  it("says it failed, without a bar", () => {
    const { rerender } = render(
      <PostingProgress state="failed" progress={null} />,
    );
    expect(
      screen.getByText("We couldn't post that. Try again."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    rerender(
      <PostingProgress
        state="failed"
        progress={null}
        failedLabel="We couldn't upload that. Try again."
      />,
    );
    expect(
      screen.getByText("We couldn't upload that. Try again."),
    ).toBeInTheDocument();
  });
});
