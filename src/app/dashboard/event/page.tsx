import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { fetchLeanDashboardEvent } from "@/lib/public-event";
import EventClient from "./EventClient";

export default async function EventPage() {
  const session = await getSession();

  const event = await fetchLeanDashboardEvent(
    session?.userId,
    session?.role === "SUPERADMIN"
  );

  if (!event) {
    return <div className="p-8">No event found.</div>;
  }

  const guests = await prisma.guest.findMany({
    where: { eventId: event.id },
    select: {
      id: true,
      name: true,
      invitationCode: true,
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return (
    <EventClient
      initialEvent={event}
      initialMedia={event.media || []}
      initialGuests={guests || []}
    />
  );
}
