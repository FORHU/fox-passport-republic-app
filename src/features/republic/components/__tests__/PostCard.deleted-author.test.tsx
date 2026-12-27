import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { MediaTagOverlay } from "@/shared/components/ui/MediaTagOverlay";
import type { MediaTag } from "@/shared/types/feed";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import type { FeedPost } from "@/features/republic/types";
import { PostCard } from "../PostCard";

/** app#628: a deleted author (api#794) is shown, not linked. */

const api = vi.hoisted(() => ({
  trackPostShare: vi.fn(),
}));

vi.mock("@/shared/api/feed", () => ({
  trackPostShare: api.trackPostShare,
  recordPostViews: vi.fn().mockResolvedValue([]),
  setPostReaction: vi.fn(),
  getPostComments: vi.fn().mockResolvedValue([]),
  addPostComment: vi.fn(),
  deletePostComment: vi.fn(),
  editPost: vi.fn(),
  voteOnPoll: vi.fn(),
  searchMentionCandidates: vi.fn().mockResolvedValue([]),
  toggleCommentLike: vi.fn(),
  editPostComment: vi.fn(),
  getReactionBreakdown: vi.fn().mockResolvedValue([]),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/republic",
  useSearchParams: () => new URLSearchParams(),
}));

const makePost = (over: Partial<FeedPost> = {}) =>
  ({
    id: "p1",
    authorId: "author",
    type: "citizen_experience",
    tab: "all",
    content: "Hello Republic",
    mediaUrls: [],
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    sendsCount: 0,
    repostsCount: 0,
    viewsCount: 0,
    isPinned: false,
    isLikedByMe: false,
    myReaction: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    author: { id: "author", name: "Ada" },
    ...over,
  }) as unknown as FeedPost;

beforeEach(() => {
  useAuthStore.setState({ user: { id: "viewer" } } as never);
});

describe("a deleted author (app#628)", () => {
  it("shows Deleted User without a profile link", () => {
    const { getByText, container } = render(
      <PostCard
        post={makePost({
          author: {
            id: "gone",
            name: "Deleted User",
            username: null,
            roleType: [],
            systemRole: "user",
            isDeleted: true,
          },
        } as never)}
      />,
    );
    expect(getByText("Deleted User").closest("a")).toBeNull();
    expect(container.querySelector('a[href="/user/gone"]')).toBeNull();
  });

  it("still links a live author", () => {
    const { container } = render(
      <PostCard
        post={makePost({
          author: { id: "ada", name: "Ada", roleType: [], systemRole: "user" },
        } as never)}
      />,
    );
    expect(container.querySelector('a[href="/user/ada"]')).not.toBeNull();
  });
});

describe("a deleted tagged person (app#628)", () => {
  const tag = (id: string, name: string, isDeleted?: boolean): MediaTag =>
    ({
      id: `t-${id}`,
      mediaUrl: "m.jpg",
      userId: id,
      x: 10,
      y: 10,
      createdAt: "2026-11-01T00:00:00.000Z",
      user: { id, name, isDeleted },
    }) as MediaTag;

  it("names them without a link, and links the others", () => {
    const { getByText, container } = render(
      <MediaTagOverlay
        defaultRevealed
        tags={[tag("gone", "Deleted User", true), tag("ada", "Ada")]}
      />,
    );
    expect(getByText("Deleted User").closest("a")).toBeNull();
    expect(container.querySelector('a[href="/user/gone"]')).toBeNull();
    expect(container.querySelector('a[href="/user/ada"]')).not.toBeNull();
    fireEvent.click(getByText("Deleted User"));
  });
});
