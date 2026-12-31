import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import ProfileSettingsClient from "../ProfileSettingsClient";

/**
 * The phone field: a country-code picker over the project's countries, the
 * saved number shown in its country's grouping, E.164 sent on save, and an
 * empty field clearing the number.
 */

const profile = vi.hoisted(() => ({
  current: { name: "Ana", username: "ana", phone: "+639171234567" } as Record<
    string,
    unknown
  >,
}));
const updateProfile = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("@/features/user/hooks/useProfile", () => ({
  useProfile: () => ({
    profile: profile.current,
    isLoading: false,
    updateProfile,
    changePassword: vi.fn(),
    deleteAccount: vi.fn(),
  }),
}));
vi.mock("@/shared/auth/useLogout", () => ({ useLogout: () => vi.fn() }));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (select: (s: unknown) => unknown) =>
    select({ user: { email: "ana@example.com" } }),
}));
vi.mock("@/features/user/components/AvatarUploader", () => ({
  default: () => null,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/shared/api/geo", () => ({
  fetchCountries: async () => [
    { code: "AQ", name: "Antarctica", flag: "🇦🇶", phoneCode: "", currency: "" },
    {
      code: "PH",
      name: "Philippines",
      flag: "🇵🇭",
      phoneCode: "63",
      currency: "PHP",
    },
    {
      code: "US",
      name: "United States",
      flag: "🇺🇸",
      phoneCode: "1",
      currency: "USD",
    },
  ],
}));

function renderSettings() {
  return render(
    createElement(
      QueryClientProvider,
      { client: new QueryClient() },
      createElement(ProfileSettingsClient),
    ),
  );
}

const phoneInput = () => screen.getByLabelText(/phone number/i);
const save = () =>
  fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

describe("ProfileSettingsClient phone field", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    profile.current = { name: "Ana", username: "ana", phone: "+639171234567" };
  });

  it("shows a saved number as its country and grouped digits", async () => {
    renderSettings();
    expect(await screen.findByText("🇵🇭 Philippines (+63)")).toBeInTheDocument();
    expect(phoneInput()).toHaveValue("917 123 4567");
  });

  it("saves a number for the picked country as E.164", async () => {
    renderSettings();
    fireEvent.click(await screen.findByText("🇵🇭 Philippines (+63)"));
    expect(screen.queryByText(/Antarctica/)).not.toBeInTheDocument();
    fireEvent.click(await screen.findByText("🇺🇸 United States (+1)"));
    fireEvent.change(phoneInput(), { target: { value: "415 555 0132" } });
    save();
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ phone: "+14155550132" }),
      ),
    );
  });

  it("sends an empty phone to clear the saved number", async () => {
    renderSettings();
    await screen.findByText("🇵🇭 Philippines (+63)");
    fireEvent.change(phoneInput(), { target: { value: "" } });
    save();
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({ phone: "" }),
      ),
    );
  });

  it("formats as typed and shows the picked country's example", async () => {
    profile.current = { name: "Ana", username: "ana", phone: "" };
    renderSettings();
    await screen.findByText("🇵🇭 Philippines (+63)");
    expect(phoneInput().getAttribute("placeholder")).toMatch(
      /^9\d\d \d{3} \d{4}$/,
    );
    fireEvent.change(phoneInput(), { target: { value: "9171234567" } });
    expect(phoneInput()).toHaveValue("917 123 4567");
    fireEvent.click(screen.getByText("🇵🇭 Philippines (+63)"));
    fireEvent.click(await screen.findByText("🇺🇸 United States (+1)"));
    // The digits stay, shown in the new country's grouping.
    await waitFor(() => expect(phoneInput()).toHaveValue("917 123 4567"));
    expect(phoneInput().getAttribute("placeholder")).toMatch(
      /^\d{3} \d{3} \d{4}$/,
    );
  });

  it("starts an empty phone on the profile's own country", async () => {
    profile.current = {
      name: "Ana",
      username: "ana",
      phone: "",
      country: "United States",
    };
    renderSettings();
    expect(
      await screen.findByText("🇺🇸 United States (+1)"),
    ).toBeInTheDocument();
  });

  it("shows an error and does not save an invalid number", async () => {
    renderSettings();
    await screen.findByText("🇵🇭 Philippines (+63)");
    fireEvent.change(phoneInput(), { target: { value: "12345678" } });
    save();
    expect(
      await screen.findAllByText(
        /valid phone number for the selected country/i,
      ),
    ).not.toHaveLength(0);
    expect(updateProfile).not.toHaveBeenCalled();
  });
});

/**
 * "Back to profile" must go back in history. As a link it pushed the profile
 * again, and the profile's own back button then returned here: a loop.
 */
describe("ProfileSettingsClient back button", () => {
  const setHistoryLength = (value: number) =>
    Object.defineProperty(window.history, "length", {
      value,
      configurable: true,
    });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    setHistoryLength(1);
  });

  it("is a button, not a link that pushes the profile again", () => {
    renderSettings();
    expect(
      screen.queryByRole("link", { name: "Back to profile" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Back to profile" }),
    ).toBeInTheDocument();
  });

  it("goes back in history when there is a previous page", () => {
    setHistoryLength(3);
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Back to profile" }));
    expect(router.back).toHaveBeenCalledOnce();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("opens the profile when settings was opened directly", () => {
    setHistoryLength(1);
    renderSettings();
    fireEvent.click(screen.getByRole("button", { name: "Back to profile" }));
    expect(router.push).toHaveBeenCalledWith("/user");
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe("ProfileSettingsClient name parts (api#817)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the saved parts and sends all three when one changes", async () => {
    profile.current = {
      name: "Fox William Mulder",
      firstName: "Fox",
      middleName: "William",
      lastName: "Mulder",
      username: "fox",
      phone: "",
    };
    renderSettings();
    expect(await screen.findByLabelText(/first name/i)).toHaveValue("Fox");
    expect(screen.getByLabelText(/middle name/i)).toHaveValue("William");
    fireEvent.change(screen.getByLabelText(/middle name/i), {
      target: { value: "" },
    });
    save();
    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: "Fox",
          middleName: "",
          lastName: "Mulder",
        }),
      ),
    );
    expect(updateProfile.mock.calls[0]).not.toHaveProperty("0.name");
  });

  it("leaves an older account's full name alone until a part is typed", async () => {
    profile.current = { name: "Ana Cruz", username: "ana", phone: "" };
    renderSettings();
    expect(await screen.findByLabelText(/first name/i)).toHaveValue("");
    save();
    await waitFor(() => expect(updateProfile).toHaveBeenCalled());
    expect(updateProfile.mock.calls[0]).not.toHaveProperty("0.firstName");
  });

  it("asks for the last name once a first name is typed", async () => {
    profile.current = { name: "Ana Cruz", username: "ana", phone: "" };
    renderSettings();
    fireEvent.change(await screen.findByLabelText(/first name/i), {
      target: { value: "Ana" },
    });
    save();
    expect(
      await screen.findByText("Last name is required"),
    ).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("names the private profile switch and the email field (app#555)", async () => {
    profile.current = { name: "Ana Cruz", username: "ana", phone: "" };
    renderSettings();
    expect(
      await screen.findByRole("switch", { name: "Private Profile" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeDisabled();
  });
});
