import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ComposePostBox } from "../ComposePostBox";
import { useAuthStore } from "@/shared/auth/useAuthStore";

/** The Posting bar in the composer (web parity with mobile#497): it fills
 * with the bytes sent, waits for the server before it is full, says
 * "Posted." on success and that it failed otherwise. */

const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: http }));

const feed = vi.hoisted(() => ({
  createPost: vi.fn(),
  searchMentionCandidates: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/shared/api/feed", () => feed);

vi.mock("next/image", () => ({
  default: ({ alt, fill: _fill, sizes: _sizes, ...props }: any) => (
    <img alt={alt ?? ""} {...props} />
  ),
}));

type UploadProgress = (event: { loaded: number; total?: number }) => void;

/** An upload the test answers when it chooses, and the progress it reports. */
function pendingUpload() {
  let resolve!: (value: unknown) => void;
  let reject!: (reason: unknown) => void;
  let onUploadProgress: UploadProgress = () => {};
  http.post.mockImplementationOnce(
    (_url: string, _body: unknown, config: { onUploadProgress: UploadProgress }) => {
      onUploadProgress = config.onUploadProgress;
      return new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
    },
  );
  return {
    progress: (loaded: number) => act(() => onUploadProgress({ loaded })),
    resolve: (url: string) =>
      act(async () => resolve({ data: { file: { url } } })),
    reject: (err: unknown) => act(async () => reject(err)),
  };
}

const photo = (size: number) =>
  new File([new Uint8Array(size)], "photo.png", { type: "image/png" });

const onPostCreated = vi.fn();
const renderBox = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ComposePostBox onPostCreated={onPostCreated} />
    </QueryClientProvider>,
  );

const pick = (container: HTMLElement, files: File[]) =>
  act(async () => {
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files },
    });
  });

const bar = () => screen.queryByTestId("posting-progress");

beforeEach(() => {
  useAuthStore.setState({
    user: { id: "u1", name: "Ana", roles: ["citizen"] } as never,
    isAuthenticated: true,
  });
  http.post.mockReset();
  feed.createPost.mockReset();
  onPostCreated.mockReset();
});

describe("ComposePostBox Posting bar", () => {
  it("fills with the bytes uploaded, never full before the server answers", async () => {
    const { container } = renderBox();
    const upload = pendingUpload();
    await pick(container, [photo(1000)]);

    expect(screen.getByText("Uploading… 0%")).toBeInTheDocument();
    upload.progress(500);
    expect(screen.getByText("Uploading… 48%")).toBeInTheDocument();
    upload.progress(1000);
    expect(screen.getByText("Uploading… 95%")).toBeInTheDocument();

    await upload.resolve("https://cdn.test/p.png");
    expect(bar()).not.toBeInTheDocument();
  });

  it("weighs several files by their size", async () => {
    const { container } = renderBox();
    const small = pendingUpload();
    pendingUpload();
    await pick(container, [photo(1000), photo(3000)]);

    small.progress(1000);
    // A quarter of the bytes: 0.95 × 0.25.
    expect(screen.getByText("Uploading… 24%")).toBeInTheDocument();
  });

  it("goes from Posting to Posted, then resets", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { container } = renderBox();
      const upload = pendingUpload();
      await pick(container, [photo(1000)]);
      await upload.resolve("https://cdn.test/p.png");

      let created!: () => void;
      feed.createPost.mockReturnValueOnce(
        new Promise<void>((res) => {
          created = res;
        }),
      );
      await act(async () => {
        fireEvent.submit(container.querySelector("form")!);
      });
      expect(screen.getByText("Posting… 95%")).toBeInTheDocument();

      await act(async () => created());
      expect(screen.getByText("Posted.")).toBeInTheDocument();
      expect(onPostCreated).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });
      expect(bar()).not.toBeInTheDocument();
      expect(onPostCreated).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("has no number for a text-only post", async () => {
    const { container } = renderBox();
    feed.createPost.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Hello Republic" },
    });
    await act(async () => {
      fireEvent.submit(container.querySelector("form")!);
    });
    expect(screen.getByText("Posting…")).toBeInTheDocument();
  });

  it("says the post failed", async () => {
    const { container } = renderBox();
    feed.createPost.mockRejectedValueOnce(new Error("offline"));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Hello Republic" },
    });
    await act(async () => {
      fireEvent.submit(container.querySelector("form")!);
    });
    expect(bar()).toHaveAttribute("data-state", "failed");
    expect(
      screen.getByText("We couldn't post that. Try again."),
    ).toBeInTheDocument();
    expect(onPostCreated).not.toHaveBeenCalled();
  });

  it("says the upload failed", async () => {
    const { container } = renderBox();
    const upload = pendingUpload();
    await pick(container, [photo(1000)]);
    await upload.reject(new Error("network"));
    expect(bar()).toHaveAttribute("data-state", "failed");
    expect(
      screen.getByText("We couldn't upload that. Try again."),
    ).toBeInTheDocument();
  });
});
