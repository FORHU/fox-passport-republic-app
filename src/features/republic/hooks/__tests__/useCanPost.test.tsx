import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import type { User } from "@/shared/auth/types";
import { useCanPost } from "../useCanPost";

const signedIn = (over: Partial<User>) =>
  useAuthStore.setState({
    user: { id: "u1", systemRole: "user", ...over } as User,
  });
const canPost = () => renderHook(() => useCanPost()).result.current;

describe("useCanPost (api#644)", () => {
  afterEach(() => useAuthStore.setState({ user: null }));

  it.each(["venueFoxer", "providerFoxer", "eventFoxer", "investor"] as const)(
    "lets a %s post",
    (role) => {
      signedIn({ roleType: [role] });
      expect(canPost()).toBe(true);
    },
  );

  it.each([[[]], [["organizer" as const]]])(
    "does not offer it to a signed-in citizen with roles %j",
    (roleType) => {
      signedIn({ roleType });
      expect(canPost()).toBe(false);
    },
  );

  it("lets an admin who may post for anyone", () => {
    signedIn({ roleType: [], permissions: ["feed:post-for-anyone"] });
    expect(canPost()).toBe(true);
  });

  it("keeps offering it signed out, where it leads to sign-in", () => {
    useAuthStore.setState({ user: null });
    expect(canPost()).toBe(true);
  });
});
