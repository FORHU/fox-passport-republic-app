import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { toast as sonnerToast } from "sonner";
import { RoleAssignmentControls } from "@/features/admin/components/RoleAssignmentControls";

/**
 * The only control in the console that hands out capability. The API refuses
 * without `roles:assign` regardless, so this is courtesy rather than the
 * boundary — but a secretary seeing a role selector they cannot use is a bug
 * worth failing a build over, and self-assignment is refused twice on purpose.
 */

const viewer = vi.hoisted(() => ({ current: null as unknown }));

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (selector: (s: { user: unknown }) => unknown) =>
    selector({ user: viewer.current }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
const toast = sonnerToast as unknown as {
  success: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};

const rolesApi = vi.hoisted(() => ({
  changeRoleTypes: vi.fn(
    async (id: string, roleType: string[], _reason?: string) => ({
      id,
      email: "someone@example.com",
      systemRole: "user",
      roleType,
    }),
  ),
  changeSystemRole: vi.fn(),
  ROLE_REASON_MAX: 500,
}));
vi.mock("@/features/admin/api/roles", () => rolesApi);

const citizen = {
  id: "citizen-1",
  email: "someone@example.com",
  systemRole: "user",
  roleType: [],
};

function renderFor(user: unknown, target = citizen) {
  viewer.current = user;
  const client = new QueryClient();
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(RoleAssignmentControls, { citizen: target }),
    ),
  );
}

describe("RoleAssignmentControls", () => {
  it("renders nothing without roles:assign", () => {
    const { container } = renderFor({
      id: "sec-1",
      permissions: ["admin:access", "queue:read", "queue:decide"],
    });
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing at all for a signed-out viewer", () => {
    const { container } = renderFor(null);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the controls to an admin holding roles:assign", () => {
    renderFor({ id: "admin-1", permissions: ["admin:access", "roles:assign"] });
    expect(screen.getByLabelText(/system role/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /apply roles/i }),
    ).toBeInTheDocument();
  });

  it("refuses to offer a viewer their own row", () => {
    renderFor(
      { id: "admin-1", permissions: ["admin:access", "roles:assign"] },
      { ...citizen, id: "admin-1" },
    );
    expect(screen.queryByLabelText(/system role/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/nobody changes their own access/i),
    ).toBeInTheDocument();
  });
});

const admin = {
  id: "admin-1",
  permissions: ["admin:access", "roles:assign"],
};

/** app#476: every role change needs a reason first. */
const giveReason = (text = "Approved by the owner") =>
  fireEvent.change(screen.getByLabelText(/reason for this change/i), {
    target: { value: text },
  });

// app#476: the admin says why, it's sent as `reason` (api#608) and shown back.
describe("RoleAssignmentControls — reason", () => {
  beforeEach(() => {
    rolesApi.changeRoleTypes.mockClear();
    toast.success.mockClear();
  });

  it("won't save a change without a reason", () => {
    renderFor(admin);
    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    const apply = screen.getByRole("button", { name: /apply roles/i });
    expect(apply).toBeDisabled();

    giveReason("   ");
    expect(apply).toBeDisabled();

    giveReason("Verified their venue documents");
    expect(apply).toBeEnabled();
  });

  it("sends the reason trimmed, shows it back, and asks again next time", async () => {
    renderFor(admin);
    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    giveReason("  Verified their venue documents  ");
    fireEvent.click(screen.getByRole("button", { name: /apply roles/i }));

    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenCalledWith(
        "citizen-1",
        ["venueFoxer"],
        "Verified their venue documents",
      ),
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringMatching(/platform roles updated/i),
        { description: "Reason: Verified their venue documents" },
      ),
    );
    expect(screen.getByLabelText(/reason for this change/i)).toHaveValue("");
  });

  it("caps the reason at the API's 500 characters", () => {
    renderFor(admin);
    expect(screen.getByLabelText(/reason for this change/i)).toHaveAttribute(
      "maxLength",
      "500",
    );
  });
});

// app#482: the panel compares against what was last saved, not the row it
// opened with, so changes in a row work without a reload.
describe("RoleAssignmentControls — changes in a row", () => {
  it("applies a second platform-role change straight after the first", async () => {
    renderFor(admin);
    const apply = () => screen.getByRole("button", { name: /apply roles/i });

    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    giveReason();
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenLastCalledWith(
        "citizen-1",
        ["venueFoxer"],
        "Approved by the owner",
      ),
    );
    // Saved: nothing left to apply.
    await waitFor(() => expect(apply()).toBeDisabled());

    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    giveReason("Added by mistake");
    expect(apply()).toBeEnabled();
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenLastCalledWith(
        "citizen-1",
        [],
        "Added by mistake",
      ),
    );
  });

  it("applies a second system-role change straight after the first", async () => {
    rolesApi.changeSystemRole.mockImplementation(
      async (id: string, systemRole: string) => ({
        id,
        email: "someone@example.com",
        systemRole,
        roleType: [],
      }),
    );
    renderFor(admin);
    // StyledSelect is a button that opens a listbox of options.
    const choose = (name: RegExp) => {
      fireEvent.click(screen.getByLabelText(/system role/i));
      fireEvent.click(screen.getByRole("option", { name }));
    };
    const apply = () => screen.getByRole("button", { name: /^apply$/i });

    choose(/queue secretary/i);
    giveReason();
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeSystemRole).toHaveBeenLastCalledWith(
        "citizen-1",
        "admin_secretary",
        "Approved by the owner",
      ),
    );
    await waitFor(() => expect(apply()).toBeDisabled());

    choose(/citizen/i);
    giveReason("Back to a citizen");
    expect(apply()).toBeEnabled();
  });
});

// api#463: Event Coordinator comes from an approved application, not here.
describe("RoleAssignmentControls — Event Coordinator", () => {
  it("doesn't offer Event Coordinator, only the other platform roles", () => {
    renderFor(admin);
    expect(
      screen.queryByRole("button", { name: /event coordinator/i }),
    ).not.toBeInTheDocument();
    for (const name of [/venue foxer/i, /event foxer/i, /provider foxer/i]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("keeps an existing Event Coordinator's role when other roles change", async () => {
    renderFor(admin, { ...citizen, roleType: ["organizer"] as never[] });

    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    giveReason();
    fireEvent.click(screen.getByRole("button", { name: /apply roles/i }));

    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenCalledWith(
        "citizen-1",
        ["organizer", "venueFoxer"],
        "Approved by the owner",
      ),
    );
  });
});
