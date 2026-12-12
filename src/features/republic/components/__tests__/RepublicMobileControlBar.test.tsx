import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import type { User } from "@/shared/auth/types";
import { RepublicMobileControlBar } from "../RepublicMobileControlBar";

const bar = () =>
  render(
    <RepublicMobileControlBar
      activeTab="all"
      onTabChange={vi.fn()}
      onComposeOpen={vi.fn()}
    />,
  );
const signedIn = (roleType: User["roleType"]) =>
  useAuthStore.setState({
    user: { id: "u1", systemRole: "user", roleType } as User,
  });
const postButton = () => screen.queryByRole("button", { name: /^post$/i });

describe("RepublicMobileControlBar compose button (api#644)", () => {
  afterEach(() => useAuthStore.setState({ user: null }));

  it("is there for a Foxer", () => {
    signedIn(["eventFoxer"]);
    bar();
    expect(postButton()).toBeInTheDocument();
  });

  it("is hidden from a citizen", () => {
    signedIn([]);
    bar();
    expect(postButton()).not.toBeInTheDocument();
  });
});
