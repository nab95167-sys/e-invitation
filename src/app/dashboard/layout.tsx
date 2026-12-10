import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardShell from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const userEvent = await prisma.event
    .findFirst({
      where: session.role === "SUPERADMIN" ? {} : { userId: session.userId },
      orderBy: [{ guests: { _count: "desc" } }, { updatedAt: "desc" }],
      select: { slug: true, title: true },
    })
    .catch(() => null);

  const eventSlug = userEvent?.slug || "hoeurn-phanith-and-seourr-sreynith";

  return (
    <DashboardShell
      session={{
        name: session.name,
        email: session.email,
        role: session.role,
      }}
      eventSlug={eventSlug}
      eventTitle={userEvent?.title}
    >
      {children}
    </DashboardShell>
  );
}
