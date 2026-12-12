import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EventGroupChatButton } from "../components/EventGroupChatButton";
import { isVoiceUrl, VoiceMessage } from "../components/VoiceMessage";
import { VoiceRecorder } from "../components/VoiceRecorder";

const getEventChat = vi.fn();
vi.mock("../api/messages", () => ({
  getEventChat: (id: string) => getEventChat(id),
  getConversations: vi.fn(async () => []),
}));
vi.mock("../store/useChatWindowsStore", () => ({
  openConversationWindow: vi.fn(),
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (pick: (s: unknown) => unknown) => pick({ user: { id: "me" } }),
}));

class FakeRecorder {
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["a"]) });
    this.onstop?.();
  }
}

const stopTrack = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn(async () => ({
        getTracks: () => [{ stop: stopTrack }],
      })),
    },
  });
});

describe("recording a voice message", () => {
  const record = async () => {
    fireEvent.click(screen.getByLabelText("Record a voice message"));
    await screen.findByLabelText("Send voice message");
  };

  it("sends the clip, and lets go of the microphone", async () => {
    const onSend = vi.fn();
    render(<VoiceRecorder onSend={onSend} sending={false} />);
    await record();
    fireEvent.click(screen.getByLabelText("Send voice message"));
    expect(onSend).toHaveBeenCalledWith(expect.any(Blob));
    expect(stopTrack).toHaveBeenCalled();
  });

  it("sends nothing on Cancel", async () => {
    const onSend = vi.fn();
    render(<VoiceRecorder onSend={onSend} sending={false} />);
    await record();
    fireEvent.click(screen.getByText("Cancel"));
    expect(onSend).not.toHaveBeenCalled();
    expect(stopTrack).toHaveBeenCalled();
  });
});

describe("a voice message", () => {
  it("is told by its .m4a address", () => {
    expect(isVoiceUrl("https://cdn.test/a.m4a?x=1")).toBe(true);
    expect(isVoiceUrl("https://cdn.test/a.mp4")).toBe(false);
  });

  it("has a play button naming who sent it", () => {
    render(
      <VoiceMessage url="https://cdn.test/a.m4a" isMine={false} from="Jo" />,
    );
    expect(
      screen.getByLabelText("Play voice message from Jo"),
    ).toBeInTheDocument();
  });
});

describe("Open group chat", () => {
  const show = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <EventGroupChatButton bookingId="b1" />
      </QueryClientProvider>,
    );

  it("shows to someone in the chat", async () => {
    getEventChat.mockResolvedValue({ conversationId: "c1" });
    show();
    expect(await screen.findByText("Open group chat")).toBeInTheDocument();
  });

  it("shows nothing to anyone else", async () => {
    getEventChat.mockResolvedValue(null);
    show();
    await waitFor(() => expect(getEventChat).toHaveBeenCalledWith("b1"));
    expect(screen.queryByText("Open group chat")).not.toBeInTheDocument();
  });
});
