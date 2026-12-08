import { getSession } from "@/lib/auth";
import { fetchLeanDashboardEvent } from "@/lib/public-event";
import MediaClient from "./MediaClient";

export default async function MediaPage() {
  const session = await getSession();

  const event = await fetchLeanDashboardEvent(
    session?.userId,
    session?.role === "SUPERADMIN"
  );

  if (!event) {
    return <div className="p-8">No event found.</div>;
  }

  return (
    <MediaClient
      initialMedia={event.media}
      eventId={event.id}
      eventSlug={event.slug}
    />
  );
}
