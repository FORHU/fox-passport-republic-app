import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationWizard, WizardStep } from "../ApplicationWizard";

vi.mock("@/shared/auth/RequireAuth", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
  RequireAuth: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("../ApplicationFlowHeader", () => ({
  ApplicationFlowHeader: () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

describe("ApplicationWizard", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  it("puts the focus on the heading of each new step", () => {
    render(
      <ApplicationWizard
        accent="#C4E85A"
        icon={null}
        title="Apply"
        subtitle=""
        summary={[]}
        agreement=""
        isPending={false}
        onSubmit={vi.fn()}
      >
        <WizardStep label="You" title="About you">
          <input aria-label="Name" />
        </WizardStep>
        <WizardStep label="Work" title="Your work">
          <input aria-label="Job" />
        </WizardStep>
      </ApplicationWizard>,
    );
    expect(document.body).toHaveFocus();
    const go = () =>
      fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    go();
    expect(screen.getByRole("heading", { name: "Your work" })).toHaveFocus();
    go();
    expect(
      screen.getByRole("heading", { name: "Review your application" }),
    ).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: /Back/ }));
    expect(screen.getByRole("heading", { name: "Your work" })).toHaveFocus();
  });
});
