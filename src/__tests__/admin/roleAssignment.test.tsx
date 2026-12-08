import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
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

const rolesApi = vi.hoisted(() => ({
  changeRoleTypes: vi.fn(async (id: string, roleType: string[]) => ({
    id,
    email: "someone@example.com",
    systemRole: "user",
    roleType,
  })),
  changeSystemRole: vi.fn(),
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

// app#482: the panel compares against what was last saved, not the row it
// opened with, so changes in a row work without a reload.
describe("RoleAssignmentControls — changes in a row", () => {
  const admin = {
    id: "admin-1",
    permissions: ["admin:access", "roles:assign"],
  };

  it("applies a second platform-role change straight after the first", async () => {
    renderFor(admin);
    const apply = () => screen.getByRole("button", { name: /apply roles/i });

    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenLastCalledWith("citizen-1", [
        "venueFoxer",
      ]),
    );
    // Saved: nothing left to apply.
    await waitFor(() => expect(apply()).toBeDisabled());

    fireEvent.click(screen.getByRole("button", { name: /venue foxer/i }));
    expect(apply()).toBeEnabled();
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenLastCalledWith(
        "citizen-1",
        [],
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
    fireEvent.click(apply());
    await waitFor(() =>
      expect(rolesApi.changeSystemRole).toHaveBeenLastCalledWith(
        "citizen-1",
        "admin_secretary",
      ),
    );
    await waitFor(() => expect(apply()).toBeDisabled());

    choose(/citizen/i);
    expect(apply()).toBeEnabled();
  });
});

// api#463: Event Coordinator comes from an approved application, not here.
describe("RoleAssignmentControls — Event Coordinator", () => {
  const admin = {
    id: "admin-1",
    permissions: ["admin:access", "roles:assign"],
  };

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
    fireEvent.click(screen.getByRole("button", { name: /apply roles/i }));

    await waitFor(() =>
      expect(rolesApi.changeRoleTypes).toHaveBeenCalledWith("citizen-1", [
        "organizer",
        "venueFoxer",
      ]),
    );
  });
});
