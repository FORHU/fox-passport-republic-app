import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const auth = vi.hoisted(() => ({
  user: { id: "admin1", permissions: [] as string[] },
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (select: (s: typeof auth) => unknown) => select(auth),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), agreement: "" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () =>
    new URLSearchParams(nav.agreement ? { agreement: nav.agreement } : {}),
}));

import AdminAgreementsPanel from "@/features/admin/components/agreements/AdminAgreementsPanel";

/** api#943: the admin screens for Foxer agreements. */

const MANAGE = "agreements:manage";
const COUNTERSIGN = "agreements:countersign";

const content = {
  title: "Event Foxer Agreement",
  clauses: [
    { key: "roles", heading: "Roles", body: "<b>Plain</b> text" },
    { key: "refunds", heading: "Refunds", body: "Net revenue" },
  ],
  termsDefinition: [
    {
      key: "platformCommissionPercent",
      label: "Commission",
      type: "percentage",
      required: true,
    },
    {
      key: "payoutDays",
      label: "Payout days",
      type: "integer",
      required: false,
    },
  ],
};

const version = (over = {}) => ({
  id: "v2",
  version: 2,
  status: "published",
  updatedAt: "2026-12-01T00:00:00Z",
  publishedAt: "2026-12-01T00:00:00Z",
  template: { role: "eventFoxer" },
  ...content,
  ...over,
});

const agreement = (over = {}) => ({
  id: "a1",
  userId: "foxer1",
  role: "eventFoxer",
  kind: "original",
  status: "draft",
  effectiveAt: "2026-12-31T16:00:00.000Z",
  expiresAt: null,
  signBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  contentHash: null,
  person: {
    id: "foxer1",
    name: "Fay Foxer",
    email: "fay@test.com",
    deletedAt: null,
  },
  templateVersion: { id: "v2", version: 2, title: content.title },
  document: {
    ...content,
    partyName: "Fay Foxer",
    templateVersion: 2,
    terms: { platformCommissionPercent: "12.50" },
  },
  signatures: [],
  events: [
    {
      id: "e1",
      fromStatus: null,
      toStatus: "draft",
      actorId: "admin2",
      actorName: "Ada Admin",
      reason: null,
      createdAt: "2026-12-01T00:00:00Z",
    },
  ],
  ...over,
});

const refusal = (status: number, message: string) => ({
  isAxiosError: true,
  response: { status, data: { message, error: { message } } },
});

/** What the API holds; each test changes what it needs. */
let server: { list: unknown[]; detail: unknown; versions: unknown[] };

function show(permissions: string[]) {
  auth.user = { id: "admin1", permissions };
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminAgreementsPanel />
    </QueryClientProvider>,
  );
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const noButton = (name: string | RegExp) =>
  expect(screen.queryByRole("button", { name })).toBeNull();

beforeEach(() => {
  nav.agreement = "";
  server = {
    list: [agreement()],
    detail: agreement(),
    versions: [version()],
  };
  api.get.mockImplementation(async (url: string) => {
    if (url === "/admin/agreements/template-versions") {
      return { data: { data: server.versions } };
    }
    if (url === "/admin/agreements") {
      const items = server.list;
      return {
        data: { data: { items, page: 1, total: items.length, totalPages: 1 } },
      };
    }
    if (url === "/users") {
      return {
        data: {
          data: [
            { id: "admin1", name: "Me Myself", email: "me@test.com" },
            { id: "foxer1", name: "Fay Foxer", email: "fay@test.com" },
          ],
        },
      };
    }
    return { data: { data: server.detail } };
  });
  api.post.mockResolvedValue({ data: { data: { id: "new1", version: 3 } } });
  api.patch.mockResolvedValue({ data: { data: { id: "v3" } } });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("the list", () => {
  it("filters by role and state, and links to each agreement", async () => {
    server.list = [agreement({ status: "awaiting_acceptance" })];
    show([MANAGE]);
    const link = await screen.findByRole("link", { name: /Fay Foxer/ });
    expect(link.getAttribute("href")).toBe("/admin/agreements?agreement=a1");

    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "eventFoxer" },
    });
    fireEvent.change(screen.getByLabelText("State"), {
      target: { value: "awaiting_acceptance" },
    });
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/admin/agreements", {
        params: {
          page: 1,
          limit: 20,
          role: "eventFoxer",
          status: "awaiting_acceptance",
        },
      }),
    );
  });

  it("says when there is nothing", async () => {
    server.list = [];
    show([MANAGE]);
    expect(await screen.findByText("No agreements yet.")).toBeTruthy();
  });

  it("explains a refusal, and offers a retry only for other errors", async () => {
    api.get.mockRejectedValue(refusal(403, "Forbidden"));
    show([MANAGE]);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /don't have permission/,
    );
    noButton("Try again");
    cleanup();

    api.get.mockRejectedValue(refusal(500, "Server trouble"));
    show([MANAGE]);
    await screen.findByRole("alert");
    expect(button("Try again")).toBeTruthy();
  });

  it("offers templates and preparing only to those who manage", async () => {
    show([COUNTERSIGN]);
    await screen.findByRole("link", { name: /Fay Foxer/ });
    noButton("Templates");
    noButton("Prepare agreement");
  });
});

describe("one agreement", () => {
  beforeEach(() => {
    nav.agreement = "a1";
  });

  it("shows terms, text as plain text, signatures and history", async () => {
    server.detail = agreement({
      status: "active",
      signatures: [
        {
          id: "s1",
          signerName: "Fay Foxer",
          capacity: "foxer",
          contentHash: "abc123",
          signedAt: "2026-12-02T00:00:00Z",
        },
      ],
    });
    show([MANAGE]);
    expect(await screen.findByText("12.50%")).toBeTruthy();
    expect(screen.getByText("<b>Plain</b> text")).toBeTruthy();
    expect(screen.getByText(/abc123/)).toBeTruthy();
    expect(screen.getByText(/Ada Admin/)).toBeTruthy();
    // Dates are Philippine dates: this instant is 1 January in Manila.
    expect(screen.getByText(/Jan 1, 2027/)).toBeTruthy();
  });

  it.each([
    ["draft", ["Send for acceptance", "Withdraw"]],
    ["awaiting_acceptance", ["Withdraw"]],
    ["awaiting_countersignature", ["Countersign", "Withdraw"]],
    ["active", ["Terminate"]],
    ["terminated", []],
  ])("offers what the state allows: %s", async (status, expected) => {
    server.detail = agreement({ status });
    show([MANAGE, COUNTERSIGN]);
    await screen.findByText("12.50%");
    expect(screen.queryAllByRole("button").map((b) => b.textContent)).toEqual(
      expected,
    );
  });

  it("keeps managing and countersigning apart", async () => {
    server.detail = agreement({ status: "awaiting_countersignature" });
    show([MANAGE]);
    await screen.findByText("12.50%");
    noButton("Countersign");
    cleanup();
    show([COUNTERSIGN]);
    await screen.findByText("12.50%");
    expect(button("Countersign")).toBeTruthy();
    noButton("Withdraw");
  });

  it("offers no action on the admin's own agreement", async () => {
    server.detail = agreement({
      userId: "admin1",
      status: "awaiting_countersignature",
    });
    show([MANAGE, COUNTERSIGN]);
    expect(await screen.findByText(/your own agreement/)).toBeTruthy();
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("countersigns only after a confirmation", async () => {
    server.detail = agreement({ status: "awaiting_countersignature" });
    show([COUNTERSIGN]);
    fireEvent.click(await screen.findByRole("button", { name: "Countersign" }));
    expect(api.post).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Countersign" }),
    );
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/agreements/a1/countersign",
        {},
      ),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it("asks for a reason before terminating", async () => {
    server.detail = agreement({ status: "active" });
    show([MANAGE]);
    fireEvent.click(await screen.findByRole("button", { name: "Terminate" }));
    const dialog = await screen.findByRole("dialog");
    const go = within(dialog).getByRole("button", { name: "Terminate" });
    fireEvent.click(go);
    expect(
      await within(dialog).findByText("Write a reason first."),
    ).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: " Fraud " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Terminate" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/agreements/a1/terminate", {
        reason: "Fraud",
      }),
    );
  });

  it("on a 409, closes, says why and loads the agreement again", async () => {
    show([MANAGE]);
    await screen.findByText("12.50%");
    api.post.mockRejectedValue(refusal(409, "It was already withdrawn"));
    server.detail = agreement({ status: "withdrawn" });
    fireEvent.click(button("Send for acceptance"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send for acceptance" }),
    );
    expect(await screen.findByText("It was already withdrawn")).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Withdrawn")).toBeTruthy();
    noButton("Send for acceptance");
  });

  it("on another error, keeps the dialog open with the message", async () => {
    show([MANAGE]);
    api.post.mockRejectedValue(refusal(403, "Not allowed"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Send for acceptance" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send for acceptance" }),
    );
    expect(await within(dialog).findByText("Not allowed")).toBeTruthy();
  });
});

describe("preparing", () => {
  const open = async () => {
    show([MANAGE]);
    fireEvent.click(
      await screen.findByRole("button", { name: "Prepare agreement" }),
    );
    await screen.findByLabelText("Person", { exact: false });
  };
  const pickPerson = async () => {
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "fa" },
    });
    fireEvent.click(await screen.findByRole("button", { name: /Fay Foxer/ }));
  };

  it("sends decimals as text, whole numbers as numbers, Manila days", async () => {
    await open();
    await pickPerson();
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "eventFoxer" },
    });
    fireEvent.change(screen.getByLabelText(/Commission/), {
      target: { value: "12.50" },
    });
    fireEvent.change(screen.getByLabelText(/Payout days/), {
      target: { value: "7" },
    });
    fireEvent.change(screen.getByLabelText(/First day/), {
      target: { value: "2027-01-01" },
    });
    fireEvent.change(screen.getByLabelText(/Last day/), {
      target: { value: "2027-12-31" },
    });
    fireEvent.click(button("Prepare as draft"));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/agreements", {
        userId: "foxer1",
        role: "eventFoxer",
        terms: { platformCommissionPercent: "12.50", payoutDays: 7 },
        effectiveAt: "2027-01-01T00:00:00.000+08:00",
        expiresAt: "2027-12-31T23:59:59.999+08:00",
      }),
    );
    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith("/admin/agreements?agreement=new1"),
    );
  });

  it("marks a wrong percentage, a missing person and dates out of order", async () => {
    await open();
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "eventFoxer" },
    });
    fireEvent.change(screen.getByLabelText(/Commission/), {
      target: { value: "101" },
    });
    fireEvent.change(screen.getByLabelText(/First day/), {
      target: { value: "2027-02-01" },
    });
    fireEvent.change(screen.getByLabelText(/Last day/), {
      target: { value: "2027-01-01" },
    });
    fireEvent.click(button("Prepare as draft"));
    expect(
      await screen.findByText("Enter a percentage from 0 to 100."),
    ).toBeTruthy();
    expect(screen.getByText("Choose a person.")).toBeTruthy();
    expect(screen.getByText(/can't be before the first/)).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("leaves the admin out of the people found", async () => {
    await open();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "test" },
    });
    await screen.findByRole("button", { name: /Fay Foxer/ });
    noButton(/Me Myself/);
  });

  it("can't start without a published template", async () => {
    server.versions = [version({ status: "draft" })];
    await open();
    expect(screen.getByText(/No template is published yet/)).toBeTruthy();
    expect(button("Prepare as draft").hasAttribute("disabled")).toBe(true);
  });
});

describe("templates", () => {
  const open = async () => {
    show([MANAGE]);
    fireEvent.click(await screen.findByRole("button", { name: "Templates" }));
    await screen.findByText("Agreement templates");
  };

  it("starts from a standard draft for every supported role", async () => {
    await open();
    for (const role of ["eventFoxer", "venueFoxer", "providerFoxer", "investor"]) {
      fireEvent.change(screen.getByLabelText("Role"), { target: { value: role } });
      fireEvent.click(button("New from the standard draft"));
      await waitFor(() => expect(api.post).toHaveBeenCalledWith(
        "/admin/agreements/template-versions", { role },
      ));
      api.post.mockClear();
    }
  });

  it("lets a draft be edited, and a published version only be copied", async () => {
    server.versions = [
      version({ id: "v3", version: 3, status: "draft" }),
      version(),
    ];
    await open();
    await screen.findByText("Version 3");
    noButton("Edit version 2");
    expect(button("Copy version 2 to a new draft")).toBeTruthy();

    fireEvent.click(button("Edit version 3"));
    fireEvent.click(button("Move clause 1 down"));
    fireEvent.change(screen.getByLabelText(/Title/), {
      target: { value: "New title" },
    });
    fireEvent.click(button("Save draft"));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        "/admin/agreements/template-versions/v3",
        {
          title: "New title",
          clauses: [content.clauses[1], content.clauses[0]],
          termsDefinition: content.termsDefinition,
        },
      ),
    );
  });

  it("warns before losing changes, but not when there are none", async () => {
    server.versions = [version({ id: "v3", version: 3, status: "draft" })];
    await open();
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit version 3" }),
    );
    fireEvent.click(button("Cancel"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Edit version 3" }),
    );
    fireEvent.change(screen.getByLabelText(/Title/), {
      target: { value: "Changed" },
    });
    fireEvent.click(button("Cancel"));
    expect(await screen.findByText("Leave without saving?")).toBeTruthy();
  });

  it("publishes after a confirmation and shows why it was refused", async () => {
    server.versions = [version({ id: "v3", version: 3, status: "draft" })];
    await open();
    api.post.mockRejectedValue(refusal(422, "Clauses missing: refunds"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Publish version 3" }),
    );
    expect(api.post).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
    expect(
      await within(dialog).findByText("Clauses missing: refunds"),
    ).toBeTruthy();
  });
});
