import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VoicePayBar } from "../components/VoicePayBar";
import { VoiceShopModal } from "../components/VoiceShopModal";
import { VoiceWallet } from "../components/VoiceWallet";
import { PurchaseReturn } from "../components/PurchaseReturn";
import type { VoiceState } from "../types";

const api = vi.hoisted(() => ({
  getVoiceBalance: vi.fn(),
  getVoiceShop: vi.fn(),
  getVoicePurchases: vi.fn(),
  buyVoicePackage: vi.fn(),
  buyTokenPack: vi.fn(),
  setVoicePayer: vi.fn(),
}));
vi.mock("../api/voice", () => api);

const toast = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const nav = vi.hoisted(() => ({ search: "", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const show = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

const shop = (money: boolean) => ({
  money,
  packages: [{ id: "p25", messages: 25, pricePhp: 50, priceTokens: 250 }],
  tokenPacks: money ? [{ id: "t250", tokens: 250, pricePhp: 50 }] : [],
});

beforeEach(() => {
  vi.clearAllMocks();
  api.getVoiceBalance.mockResolvedValue({
    remaining: 3,
    tokens: { earned: 100, bought: 200 },
  });
  api.getVoiceShop.mockResolvedValue(shop(true));
  api.getVoicePurchases.mockResolvedValue([]);
});

const state = (over: Partial<VoiceState>): VoiceState => ({
  charged: true,
  payerIsMe: true,
  remaining: 3,
  stopped: false,
  canSend: true,
  canTakeOver: false,
  reason: null,
  ...over,
});

const bar = (voice: VoiceState) =>
  show(<VoicePayBar conversationId="c1" voice={voice} otherName="Ana" />);

describe("who pays for a chat", () => {
  it("shows the payer what is left, and lets them stop", async () => {
    bar(state({}));
    expect(screen.getByText("3 voice messages left")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Stop paying"));
    await waitFor(() =>
      expect(api.setVoicePayer).toHaveBeenCalledWith("c1", "stop"),
    );
  });

  it("lets the other person take over", async () => {
    bar(
      state({
        payerIsMe: false,
        remaining: null,
        stopped: true,
        canSend: false,
        canTakeOver: true,
        reason: "VOICE_PAYER_STOPPED",
      }),
    );
    expect(
      screen.getByText("Ana stopped paying for this chat."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText("Pay instead"));
    await waitFor(() =>
      expect(api.setVoicePayer).toHaveBeenCalledWith("c1", "take"),
    );
  });

  it("offers messages to someone who needs their own to take over", async () => {
    bar(
      state({
        payerIsMe: false,
        remaining: null,
        canSend: false,
        reason: "VOICE_EMPTY",
      }),
    );
    expect(screen.queryByText("Pay instead")).toBeNull();
    fireEvent.click(screen.getByText("Get messages"));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("the voice shop", () => {
  it("buys a package with Tokens", async () => {
    api.buyVoicePackage.mockResolvedValue({
      id: "1",
      status: "completed",
      messages: 25,
      tokens: 0,
      checkoutUrl: null,
    });
    show(<VoiceShopModal onClose={vi.fn()} />);
    const button = await screen.findByRole("button", { name: "250 Tokens" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("25 voice messages added."),
    );
    expect(api.buyVoicePackage).toHaveBeenCalledWith(
      "p25",
      "tokens",
      expect.any(String),
    );
  });

  it("repeats the same key when a failed purchase is retried", async () => {
    api.buyTokenPack.mockRejectedValue(new Error("offline"));
    show(<VoiceShopModal onClose={vi.fn()} />);
    await screen.findByText("Top up Tokens");
    const button = screen.getAllByRole("button", { name: "₱50" })[1];
    fireEvent.click(button);
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(api.buyTokenPack).toHaveBeenCalledTimes(2));
    const [first, second] = api.buyTokenPack.mock.calls;
    expect(second[1]).toBe(first[1]);
  });

  it("shows no money prices while money sales are off", async () => {
    api.getVoiceShop.mockResolvedValue(shop(false));
    show(<VoiceShopModal onClose={vi.fn()} />);
    await screen.findByText("25 messages");
    expect(screen.queryByText("₱50")).toBeNull();
    expect(screen.queryByText("Top up Tokens")).toBeNull();
  });
});

describe("coming back from payment", () => {
  it("says a cancelled payment charged nothing", () => {
    nav.search = "purchase=cancelled";
    show(<PurchaseReturn />);
    expect(toast.info).toHaveBeenCalled();
    expect(nav.replace).toHaveBeenCalledWith("/messages");
  });
});

describe("the voice wallet in a private chat", () => {
  const wallet = () => show(<VoiceWallet />);

  it("shows what is left and the packages with their prices", async () => {
    api.getVoiceBalance.mockResolvedValue({
      remaining: 20,
      tokens: { earned: 300, bought: 0 },
    });
    wallet();
    expect(
      await screen.findByText("You have 20 voice messages left"),
    ).toBeInTheDocument();
    expect(await screen.findByText("25 messages")).toBeInTheDocument();
    expect(screen.getByText("250 Tokens")).toBeInTheDocument();
    expect(screen.getByText("₱50")).toBeInTheDocument();
    expect(screen.queryByText(/Running low/)).not.toBeInTheDocument();
  });

  it("says so when running low", async () => {
    api.getVoiceBalance.mockResolvedValue({
      remaining: 5,
      tokens: { earned: 0, bought: 0 },
    });
    wallet();
    expect(await screen.findByText(/Running low/)).toBeInTheDocument();
  });

  it("says so when there are none left, and buys with Tokens", async () => {
    api.getVoiceBalance.mockResolvedValue({
      remaining: 0,
      tokens: { earned: 300, bought: 0 },
    });
    api.buyVoicePackage.mockResolvedValue({
      id: "x",
      status: "completed",
      messages: 25,
      tokens: 0,
      checkoutUrl: null,
    });
    wallet();
    expect(
      await screen.findByText(/out of voice messages/),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByText("250 Tokens"));
    await waitFor(() =>
      expect(api.buyVoicePackage).toHaveBeenCalledWith(
        "p25",
        "tokens",
        expect.any(String),
      ),
    );
  });

  it("cannot buy with Tokens it does not have", async () => {
    api.getVoiceBalance.mockResolvedValue({
      remaining: 0,
      tokens: { earned: 100, bought: 0 },
    });
    wallet();
    expect(await screen.findByText("250 Tokens")).toBeDisabled();
  });
});
