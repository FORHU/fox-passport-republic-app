import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import PrivacyPolicyPage from "@/app/privacy/page";
import { TermsPrivacyModal } from "@/features/auth/components/TermsPrivacyModal";
import { PERSONAL_DATA_COLLECTED } from "@/shared/constants/personalData";

vi.mock("@/features/landing/components/sections/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("@/features/landing/components/sections/LandingFooter", () => ({
  default: () => null,
}));
vi.mock("@/shared/components/ui/BackButton", () => ({
  BackButton: () => null,
}));

function expectFullList() {
  for (const { label, text } of PERSONAL_DATA_COLLECTED) {
    expect(screen.getByText(`${label}:`).closest("li")).toHaveTextContent(
      `${label}: ${text}`,
    );
  }
}

describe("personal data we collect (app#660)", () => {
  it("is listed on the privacy page", () => {
    render(<PrivacyPolicyPage />);
    expectFullList();
  });

  it("is the same list in the sign-up text", () => {
    render(
      <TermsPrivacyModal
        initialTab="privacy"
        onClose={vi.fn()}
        onAccept={vi.fn()}
      />,
    );
    expectFullList();
  });

  it("names the documents people upload", () => {
    const all = PERSONAL_DATA_COLLECTED.map(({ text }) => text).join(" ");
    for (const kind of [
      /government ID/,
      /selfie/,
      /NBI/,
      /TIN/,
      /permit/,
      /proof of funds/,
      /voice messages/,
    ])
      expect(all).toMatch(kind);
  });

  it("says posts and messages stay after an account is deleted", () => {
    render(
      <TermsPrivacyModal
        initialTab="privacy"
        onClose={vi.fn()}
        onAccept={vi.fn()}
      />,
    );
    expect(screen.getByText(/Deleted User/)).toHaveTextContent(
      /posts, reviews, and messages stay/,
    );
  });
});
