import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sanitizeString } from "@/lib/security";
import { ASSET_DATA_MARKER, PublicMediaItem, rewriteMediaUrl } from "@/lib/public-event";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId");
    const slug = searchParams.get("slug");

    let rows: PublicMediaItem[] = [];
    if (eventId) {
      rows = await prisma.$queryRaw<PublicMediaItem[]>`
        SELECT id, "eventId", title, "mediaType", caption, category, "sortOrder", "createdAt",
               CASE WHEN url LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE url END AS url
        FROM "MediaItem"
        WHERE "eventId" = ${eventId}
        ORDER BY "sortOrder" ASC, "createdAt" DESC
      `;
    } else if (slug) {
      rows = await prisma.$queryRaw<PublicMediaItem[]>`
        SELECT m.id, m."eventId", m.title, m."mediaType", m.caption, m.category, m."sortOrder", m."createdAt",
               CASE WHEN m.url LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE m.url END AS url
        FROM "MediaItem" m
        INNER JOIN "Event" e ON e.id = m."eventId"
        WHERE LOWER(e.slug) = LOWER(${slug})
        ORDER BY m."sortOrder" ASC, m."createdAt" DESC
      `;
    }

    if (rows.length === 0) {
      rows = await prisma.$queryRaw<PublicMediaItem[]>`
        SELECT id, "eventId", title, "mediaType", caption, category, "sortOrder", "createdAt",
               CASE WHEN url LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE url END AS url
        FROM "MediaItem"
        ORDER BY "sortOrder" ASC, "createdAt" DESC
        LIMIT 50
      `;
    }

    const items = rows.map((m) => {
      const mVer = m.createdAt ? new Date(m.createdAt).getTime() : 1;
      return { ...m, url: rewriteMediaUrl(m.url, m.id, mVer) };
    });

    const headers = slug
      ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" }
      : { "Cache-Control": "private, no-store" };

    return NextResponse.json({ success: true, items }, { headers });
  } catch (error) {
    return NextResponse.json({ error: "Failed to load media" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role === "GUEST") {
      return NextResponse.json(
        { error: "Access denied. Your account has restricted view-only permissions and cannot upload media." },
        { status: 403 }
      );
    }

    const { eventId, title, mediaType, url, caption, category } = await req.json();

    if (!eventId || !url) {
      return NextResponse.json({ error: "Event ID and media URL are required" }, { status: 400 });
    }

    const item = await prisma.mediaItem.create({
      data: {
        eventId,
        title: title ? sanitizeString(title) : null,
        mediaType: mediaType === "VIDEO" ? "VIDEO" : "PHOTO",
        url,
        caption: caption ? sanitizeString(caption) : null,
        category: category || "GALLERY",
      },
    });

    // Also mirror to other events so all invitation URL slugs display newly uploaded gallery photos
    try {
      const otherEvents = await prisma.event.findMany({
        where: { NOT: { id: eventId } },
        select: { id: true },
      });
      for (const ev of otherEvents) {
        await prisma.mediaItem.create({
          data: {
            eventId: ev.id,
            title: title ? sanitizeString(title) : null,
            mediaType: mediaType === "VIDEO" ? "VIDEO" : "PHOTO",
            url,
            caption: caption ? sanitizeString(caption) : null,
            category: category || "GALLERY",
          },
        }).catch(() => {});
      }
    } catch (syncErr) {
      console.warn("Mirror media to other events notice:", syncErr);
    }

    revalidateTag("events");

    const safeVer = item.createdAt ? new Date(item.createdAt).getTime() : Date.now();
    const safeItem = {
      ...item,
      url: item.url.startsWith("data:") ? `/api/asset/media/${encodeURIComponent(item.id)}?v=${safeVer}` : item.url,
    };

    return NextResponse.json({ success: true, item: safeItem });
  } catch (error) {
    return NextResponse.json({ error: "Failed to add media item" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role === "GUEST") {
      return NextResponse.json(
        { error: "Access denied. Your account has restricted view-only permissions and cannot modify media." },
        { status: 403 }
      );
    }

    const { id, title, caption, category, sortOrder } = await req.json();

    if (!id) {
      return NextResponse.json({ error: "Media ID required" }, { status: 400 });
    }

    const item = await prisma.mediaItem.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: sanitizeString(title) }),
        ...(caption !== undefined && { caption: sanitizeString(caption) }),
        ...(category !== undefined && { category }),
        ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) }),
      },
    });

    revalidateTag("events");
    return NextResponse.json({ success: true, item });
  } catch (error) {
    return NextResponse.json({ error: "Failed to update media item" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (session.role === "GUEST") {
      return NextResponse.json(
        { error: "Access denied. Your account has restricted view-only permissions and cannot delete media." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");
    let all = searchParams.get("all");
    let eventId = searchParams.get("eventId");

    if (!id && !all) {
      try {
        const body = await req.json();
        id = body?.id;
        all = body?.all ? "true" : all;
        eventId = body?.eventId || eventId;
      } catch (e) {}
    }

    // Bulk Delete All Media for an Event
    if (all === "true" || all === "1") {
      if (!eventId) {
        return NextResponse.json(
          { error: "eventId is required to delete all media." },
          { status: 400 }
        );
      }

      // Security check: non-superadmin can only delete their own event's media
      if (session.role !== "SUPERADMIN") {
        const event = await prisma.event.findFirst({
          where: { id: eventId, userId: session.userId },
        });
        if (!event) {
          return NextResponse.json(
            { error: "Event not found or unauthorized." },
            { status: 403 }
          );
        }
      }

      const result = await prisma.mediaItem.deleteMany({
        where: { eventId },
      });

      revalidateTag("events");
      return NextResponse.json({
        success: true,
        count: result.count,
        message: `Successfully deleted all ${result.count} media items.`,
      });
    }

    // Single item delete
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    const itemToDelete = await prisma.mediaItem.findUnique({
      where: { id },
      select: { url: true },
    });

    if (itemToDelete?.url) {
      await prisma.mediaItem.deleteMany({
        where: { url: itemToDelete.url },
      }).catch(() => {});
    } else {
      await prisma.mediaItem.delete({
        where: { id },
      }).catch(() => {});
    }

    revalidateTag("events");
    return NextResponse.json({ success: true, message: "Media deleted" });
  } catch (error) {
    return NextResponse.json({ error: "Failed to delete media" }, { status: 500 });
  }
}
