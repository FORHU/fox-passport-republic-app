import { cookies } from "next/headers";
import { SESSION_COOKIES } from "@/shared/auth/session-cookies";
import { config } from "@/shared/lib/config";
import { isPersonalCode } from "@/features/personal-qr/lib/personalCode";

/**
 * Who a personal code belongs to (api#605, `GET /personal-code/:code`).
 *
 * - `invalid`: the code is malformed, wrong or replaced, or the citizen and
 *   the viewer have blocked each other. The API gives one answer (404) for
 *   all of them, and so does this page.
 * - `unavailable`: the API could not be asked (down, or too many tries), which
 *   says nothing about the code.
 *
 * Never cached, and never logged: the code is in the URL, and a replaced code
 * must stop working at once. The session goes along, if there is one, so the
 * API can apply blocks.
 */
export type PersonalCodeLookup =
  | { status: "found"; name: string; photo: string | null }
  | { status: "invalid" }
  | { status: "unavailable" };

export async function lookupPersonalCode(
  code: string,
): Promise<PersonalCodeLookup> {
  if (!isPersonalCode(code)) return { status: "invalid" };

  const jar = await cookies();
  const session = SESSION_COOKIES.map((name) => {
    const value = jar.get(name)?.value;
    return value ? `${name}=${value}` : null;
  }).filter(Boolean);

  try {
    const res = await fetch(
      `${config.apiUrl}/personal-code/${encodeURIComponent(code)}`,
      {
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          ...(session.length ? { Cookie: session.join("; ") } : {}),
        },
      },
    );
    if (res.status === 404) return { status: "invalid" };
    if (!res.ok) return { status: "unavailable" };

    const body = (await res.json()) as {
      data?: { name?: unknown; photo?: unknown };
    };
    const name = body.data?.name;
    if (typeof name !== "string" || !name.trim()) {
      return { status: "unavailable" };
    }
    const photo = body.data?.photo;
    return {
      status: "found",
      name: name.trim(),
      photo: typeof photo === "string" && photo ? photo : null,
    };
  } catch {
    return { status: "unavailable" };
  }
}
