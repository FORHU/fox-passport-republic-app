import api from "@/shared/lib/axios";

/** The link the signed-in citizen's own QR holds (`GET /personal-code/me`). */
export async function fetchMyPersonalQr(): Promise<string> {
  const resp = await api.get("/personal-code/me");
  const url = resp.data?.data?.url;
  if (typeof url !== "string" || !url) throw new Error("No personal code");
  return url;
}
