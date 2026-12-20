import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import QueryProvider from "../QueryProvider";
import { useAuthStore } from "@/shared/auth/useAuthStore";

/** app#605: a private address never outlives the account it was sent to. */

const read = vi.fn();
let client: QueryClient;
const keep = (c: QueryClient) => {
  client = c;
};

function Booking() {
  const queryClient = useQueryClient();
  useEffect(() => keep(queryClient), [queryClient]);
  const { data } = useQuery({
    queryKey: ["user-bookings", "detail", "b1"],
    queryFn: read,
    retry: false,
  });
  return <p>{(data as string) ?? "nothing"}</p>;
}

const as = (id: string | null) =>
  act(() =>
    useAuthStore.setState({
      isAuthenticated: id !== null,
      user: id === null ? null : ({ id } as never),
    }),
  );

beforeEach(() => {
  read.mockReset();
  as("ana");
});

const open = async () => {
  read.mockResolvedValueOnce("12 Sample Street");
  render(
    <QueryProvider>
      <Booking />
    </QueryProvider>,
  );
  await screen.findByText("12 Sample Street");
  // Pages visited earlier, and something that holds no address.
  client.setQueryData(["invitation", "tok"], "12 Sample Street");
  client.setQueryData(["places", "mine"], ["12 Sample Street"]);
  client.setQueryData(["venues"], "public");
};

const cached = () =>
  JSON.stringify(
    client
      .getQueryCache()
      .getAll()
      .map((q) => q.state.data),
  );

describe("QueryProvider, when the account changes", () => {
  it("drops addresses on a sign-out, without asking the API again", async () => {
    await open();
    as(null);
    expect(await screen.findByText("nothing")).toBeInTheDocument();
    expect(cached()).not.toContain("12 Sample Street");
    expect(client.getQueryData(["venues"])).toBe("public");
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads them again for another account", async () => {
    await open();
    read.mockResolvedValueOnce("name and city");
    as("ben");
    expect(await screen.findByText("name and city")).toBeInTheDocument();
    expect(cached()).not.toContain("12 Sample Street");
  });

  it("leaves them alone when the same account's profile is updated", async () => {
    await open();
    as("ana");
    await waitFor(() => expect(cached()).toContain("12 Sample Street"));
    expect(read).toHaveBeenCalledTimes(1);
  });
});
