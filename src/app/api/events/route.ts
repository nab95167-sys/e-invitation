import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sanitizeString } from "@/lib/security";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");

    if (slug) {
      let event = await prisma.event.findUnique({
        where: { slug },
        include: {
          media: { orderBy: { sortOrder: "asc" } },
          _count: {
            select: { guests: true, wishes: true },
          },
        },
      });

      // Fallback: If not found by custom slug, gracefully return the active published wedding event
      if (!event) {
        event = await prisma.event.findFirst({
          orderBy: { updatedAt: "desc" },
          include: {
            media: { orderBy: { sortOrder: "asc" } },
            _count: {
              select: { guests: true, wishes: true },
            },
          },
        });
      }

      if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404, headers: NO_CACHE_HEADERS });
      }

      if (!event.media || event.media.length === 0) {
        event.media = await prisma.mediaItem.findMany({
          orderBy: { sortOrder: "asc" },
        });
      }

      return NextResponse.json({ success: true, event }, { headers: NO_CACHE_HEADERS });
    }

    const session = await getSession();
    const event = await prisma.event.findFirst({
      where: session && session.role !== "SUPERADMIN" ? { userId: session.userId } : {},
      orderBy: { updatedAt: "desc" },
      include: {
        media: true,
        _count: {
          select: { guests: true, wishes: true },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404, headers: NO_CACHE_HEADERS });
    }

    return NextResponse.json({ success: true, event }, { headers: NO_CACHE_HEADERS });
  } catch (error) {
    console.error("GET /api/events error:", error);
    return NextResponse.json({ error: "Failed to load event", details: String(error) }, { status: 500, headers: NO_CACHE_HEADERS });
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
        { error: "Access denied. Your account has restricted view-only permissions and cannot modify event settings." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      id,
      slug,
      title,
      groomName,
      groomNameEn,
      groomParents,
      brideName,
      brideNameEn,
      brideParents,
      quote,
      story,
      eventDate,
      ceremonyTime,
      receptionTime,
      venueName,
      venueAddress,
      googleMapsUrl,
      coverImageUrl,
      groomPhotoUrl,
      bridePhotoUrl,
      theme,
      musicUrl,
      videoUrl,
      dressCode,
      bankAccountInfo,
      lunarDate,
      contacts,
      programme,
      couplePhotoUrl,
      venuePhotoUrl,
      mapQrUrl,
      telegramBotToken,
      telegramChatId,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "Event ID is required" }, { status: 400 });
    }

    // Clean and validate custom slug if provided
    let cleanSlug: string | undefined = undefined;
    if (slug) {
      cleanSlug = slug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");

      if (cleanSlug) {
        const existing = await prisma.event.findFirst({
          where: { slug: cleanSlug, NOT: { id } },
        });
        if (existing) {
          return NextResponse.json(
            { error: "This URL slug is already taken. Please choose another." },
            { status: 400 }
          );
        }
      }
    }

    const updated = await prisma.event.update({
      where: { id },
      data: {
        ...(cleanSlug && { slug: cleanSlug }),
        ...(title && { title: sanitizeString(title) }),
        ...(groomName && { groomName: sanitizeString(groomName) }),
        ...(groomNameEn !== undefined && { groomNameEn: sanitizeString(groomNameEn) }),
        ...(groomParents !== undefined && { groomParents: sanitizeString(groomParents) }),
        ...(brideName && { brideName: sanitizeString(brideName) }),
        ...(brideNameEn !== undefined && { brideNameEn: sanitizeString(brideNameEn) }),
        ...(brideParents !== undefined && { brideParents: sanitizeString(brideParents) }),
        ...(quote !== undefined && { quote: sanitizeString(quote) }),
        ...(story !== undefined && { story: sanitizeString(story) }),
        ...(eventDate && { eventDate: new Date(eventDate) }),
        ...(ceremonyTime !== undefined && { ceremonyTime: sanitizeString(ceremonyTime) }),
        ...(receptionTime !== undefined && { receptionTime: sanitizeString(receptionTime) }),
        ...(venueName && { venueName: sanitizeString(venueName) }),
        ...(venueAddress && { venueAddress: sanitizeString(venueAddress) }),
        ...(googleMapsUrl !== undefined && { googleMapsUrl }),
        ...(coverImageUrl !== undefined && { coverImageUrl }),
        ...(groomPhotoUrl !== undefined && { groomPhotoUrl }),
        ...(bridePhotoUrl !== undefined && { bridePhotoUrl }),
        ...(theme && { theme }),
        ...(musicUrl !== undefined && { musicUrl }),
        ...(videoUrl !== undefined && { videoUrl }),
        ...(dressCode !== undefined && { dressCode: sanitizeString(dressCode) }),
        ...(bankAccountInfo !== undefined && { bankAccountInfo: sanitizeString(bankAccountInfo) }),
        ...(lunarDate !== undefined && { lunarDate: sanitizeString(lunarDate) }),
        ...(contacts !== undefined && { contacts: sanitizeString(contacts) }),
        ...(programme !== undefined && { programme: sanitizeString(programme) }),
        ...(couplePhotoUrl !== undefined && { couplePhotoUrl }),
        ...(venuePhotoUrl !== undefined && { venuePhotoUrl }),
        ...(mapQrUrl !== undefined && { mapQrUrl }),
        ...(telegramBotToken !== undefined && { telegramBotToken: telegramBotToken ? sanitizeString(telegramBotToken) : null }),
        ...(telegramChatId !== undefined && { telegramChatId: telegramChatId ? sanitizeString(telegramChatId) : null }),
      },
    });

    // Sync theme to all events so any slug opened by the user or guests displays the exact same customized theme
    if (theme) {
      await prisma.event.updateMany({
        where: { NOT: { id } },
        data: { theme },
      }).catch((e) => console.warn("Sync theme to other events notice:", e?.message));
    }

    // Sync wedding photos to all events so any slug opened by the user or guests displays the exact same photos
    if (coverImageUrl || couplePhotoUrl || groomPhotoUrl || bridePhotoUrl || venuePhotoUrl || mapQrUrl) {
      await prisma.event.updateMany({
        where: { NOT: { id } },
        data: {
          ...(coverImageUrl !== undefined && { coverImageUrl }),
          ...(couplePhotoUrl !== undefined && { couplePhotoUrl }),
          ...(groomPhotoUrl !== undefined && { groomPhotoUrl }),
          ...(bridePhotoUrl !== undefined && { bridePhotoUrl }),
          ...(venuePhotoUrl !== undefined && { venuePhotoUrl }),
          ...(mapQrUrl !== undefined && { mapQrUrl }),
        },
      }).catch((e) => console.warn("Sync photos to other events notice:", e?.message));
    }

    // Sync telegram credentials to all events so instant alerts work regardless of URL slug
    if (telegramBotToken !== undefined) {
      await prisma.event.updateMany({
        where: { NOT: { id } },
        data: {
          telegramBotToken: telegramBotToken ? sanitizeString(telegramBotToken) : null,
          telegramChatId: telegramChatId ? sanitizeString(telegramChatId) : null,
        },
      }).catch((e) => console.warn("Sync telegram to other events notice:", e?.message));
    }

    return NextResponse.json({ success: true, event: updated });
  } catch (error) {
    console.error("Update event error:", error);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}
