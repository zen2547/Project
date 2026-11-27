import { unstable_rethrow } from "next/navigation";
import { getMyServices } from "@/lib/data/me";
import { getStreamingServices } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";
import { MyServicesCard } from "./my-services-card";

/**
 * The "My apps" card under every Member library page (see layout.tsx). Reads the session, so it
 * sits behind <Suspense>; a Guest (the page is redirecting) or a failed call shows nothing.
 */
export async function MyServicesSection() {
  const token = await getAccessToken();
  if (!token) return null;
  let services;
  let mine;
  try {
    [services, mine] = await Promise.all([getStreamingServices(), getMyServices(token)]);
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
  if (services.length === 0) return null;
  return <MyServicesCard services={services} initialIds={mine.data.map((s) => s.id)} />;
}
