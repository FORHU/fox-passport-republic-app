import { requireAuth } from "@/shared/lib/server/auth";
import { MyPlacesClient } from "@/shared/components/places/MyPlacesClient";

// Private to the signed-in person: never cached.
export const dynamic = "force-dynamic";

export const metadata = { title: "My places" };

export default async function MyPlacesPage() {
  await requireAuth();
  return <MyPlacesClient />;
}
