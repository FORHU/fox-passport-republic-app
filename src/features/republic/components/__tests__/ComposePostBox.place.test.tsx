import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ComposePostBox } from "../ComposePostBox";
import { useAuthStore } from "@/shared/auth/useAuthStore";

/** A video with no linked venue or event gets a city from the poster
 * (api#646). */

const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: http }));

const feed = vi.hoisted(() => ({
  createPost: vi.fn(),
  searchMentionCandidates: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/shared/api/feed", () => feed);

// The country, province and city lists have their own tests.
vi.mock("@/shared/components/ui/CascadingLocationFields", () => ({
  CascadingLocationFields: ({
    value,
    onChange,
  }: {
    value: { country: string };
    onChange: (next: object) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onChange({ country: value.country, state: "Cebu", city: "Cebu City" })
      }
    >
      Pick Cebu City
    </button>
  ),
}));

const upload = async (container: HTMLElement, url: string, type: string) => {
  http.post.mockResolvedValueOnce({ data: { file: { url } } });
  const file = new File([new Uint8Array(10)], url.split("/").pop()!, { type });
  await act(async () => {
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
  });
};

const send = async (container: HTMLElement) => {
  await act(async () => {
    fireEvent.submit(container.querySelector("form")!);
  });
};

const renderBox = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ComposePostBox />
    </QueryClientProvider>,
  );

beforeEach(() => {
  useAuthStore.setState({
    user: { id: "u1", name: "Ana", roles: ["citizen"] } as never,
    isAuthenticated: true,
  });
  http.post.mockReset();
  feed.createPost.mockReset().mockResolvedValue({});
});

describe("ComposePostBox video place", () => {
  it("asks for the city and sends it with the video", async () => {
    const { container } = renderBox();
    await upload(container, "https://cdn.test/a.mp4", "video/mp4");

    await send(container);
    expect(
      screen.getByText("Choose the city where this video was taken."),
    ).toBeInTheDocument();
    expect(feed.createPost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Pick Cebu City"));
    await send(container);
    expect(feed.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        location: {
          city: "Cebu City",
          province: "Cebu",
          country: "Philippines",
        },
      }),
    );
  });

  it("does not ask for a photo", async () => {
    const { container } = renderBox();
    await upload(container, "https://cdn.test/a.png", "image/png");
    expect(screen.queryByText("Pick Cebu City")).not.toBeInTheDocument();

    await send(container);
    expect(feed.createPost.mock.calls[0][0]).not.toHaveProperty("location");
  });
});
