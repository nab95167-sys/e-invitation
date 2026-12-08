import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { sanitizeString } from "@/lib/security";
import { fetchLeanDashboardEvent, getCachedPublicEvent } from "@/lib/public-event";

export const dynamic = "force-dynamic";

const NO_CACHE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
};

const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

function isProxyAssetUrl(val: unknown): boolean {
  return typeof val === "string" && val.startsWith("/api/asset/");
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");

    if (slug) {
      const event = await getCachedPublicEvent(slug);
      if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404, headers: NO_CACHE_HEADERS });
      }
      return NextResponse.json({ success: true, event }, { headers: PUBLIC_CACHE_HEADERS });
    }

    const session = await getSession();
    const event = session
      ? await fetchLeanDashboardEvent(session.userId, session.role === "SUPERADMIN")
      : await getCachedPublicEvent("");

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

    // Preserve existing DB data URLs if dashboard sent back /api/asset/... proxy URLs
    const safeCover = isProxyAssetUrl(coverImageUrl) ? undefined : coverImageUrl;
    const safeGroomPhoto = isProxyAssetUrl(groomPhotoUrl) ? undefined : groomPhotoUrl;
    const safeBridePhoto = isProxyAssetUrl(bridePhotoUrl) ? undefined : bridePhotoUrl;
    const safeCouplePhoto = isProxyAssetUrl(couplePhotoUrl) ? undefined : couplePhotoUrl;
    const safeVenuePhoto = isProxyAssetUrl(venuePhotoUrl) ? undefined : venuePhotoUrl;
    const safeMapQr = isProxyAssetUrl(mapQrUrl) ? undefined : mapQrUrl;
    const safeMusicUrl = isProxyAssetUrl(musicUrl) ? undefined : musicUrl;

    let finalBankAccountInfo = bankAccountInfo;
    let finalTheme = theme;

    const bankNeedsRestore =
      typeof bankAccountInfo === "string" &&
      bankAccountInfo.includes("/api/asset/event/") &&
      bankAccountInfo.includes("/bankqr");
    const themeNeedsRestore =
      typeof theme === "string" &&
      theme.includes("/api/asset/event/") &&
      theme.includes("/social");

    if (bankNeedsRestore || themeNeedsRestore) {
      const currentRow = await prisma.event.findUnique({
        where: { id },
        select: {
          bankAccountInfo: bankNeedsRestore,
          theme: themeNeedsRestore,
        },
      });

      if (bankNeedsRestore && currentRow?.bankAccountInfo) {
        try {
          const nextBank = JSON.parse(bankAccountInfo);
          const prevBank = JSON.parse(currentRow.bankAccountInfo);
          if (isProxyAssetUrl(nextBank?.qrImageUrl) && prevBank?.qrImageUrl) {
            nextBank.qrImageUrl = prevBank.qrImageUrl;
            finalBankAccountInfo = JSON.stringify(nextBank);
          }
        } catch {}
      }

      if (themeNeedsRestore && currentRow?.theme) {
        try {
          const nextTheme = JSON.parse(theme);
          const prevTheme = JSON.parse(currentRow.theme);
          if (isProxyAssetUrl(nextTheme?.socialSharePhoto) && prevTheme?.socialSharePhoto) {
            nextTheme.socialSharePhoto = prevTheme.socialSharePhoto;
            finalTheme = JSON.stringify(nextTheme);
          }
        } catch {}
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
        ...(safeCover !== undefined && { coverImageUrl: safeCover }),
        ...(safeGroomPhoto !== undefined && { groomPhotoUrl: safeGroomPhoto }),
        ...(safeBridePhoto !== undefined && { bridePhotoUrl: safeBridePhoto }),
        ...(finalTheme && { theme: finalTheme }),
        ...(safeMusicUrl !== undefined && { musicUrl: safeMusicUrl }),
        ...(videoUrl !== undefined && { videoUrl }),
        ...(dressCode !== undefined && { dressCode: sanitizeString(dressCode) }),
        ...(finalBankAccountInfo !== undefined && { bankAccountInfo: sanitizeString(finalBankAccountInfo) }),
        ...(lunarDate !== undefined && { lunarDate: sanitizeString(lunarDate) }),
        ...(contacts !== undefined && { contacts: sanitizeString(contacts) }),
        ...(programme !== undefined && { programme: sanitizeString(programme) }),
        ...(safeCouplePhoto !== undefined && { couplePhotoUrl: safeCouplePhoto }),
        ...(safeVenuePhoto !== undefined && { venuePhotoUrl: safeVenuePhoto }),
        ...(safeMapQr !== undefined && { mapQrUrl: safeMapQr }),
        ...(telegramBotToken !== undefined && { telegramBotToken: telegramBotToken ? sanitizeString(telegramBotToken) : null }),
        ...(telegramChatId !== undefined && { telegramChatId: telegramChatId ? sanitizeString(telegramChatId) : null }),
      },
    });

    // Sync theme to all events so any slug opened by the user or guests displays the exact same customized theme
    if (finalTheme) {
      await prisma.event.updateMany({
        where: { NOT: { id } },
        data: { theme: finalTheme },
      }).catch((e) => console.warn("Sync theme to other events notice:", e?.message));
    }

    // Sync wedding photos to all events so any slug opened by the user or guests displays the exact same photos
    if (safeCover || safeCouplePhoto || safeGroomPhoto || safeBridePhoto || safeVenuePhoto || safeMapQr) {
      await prisma.event.updateMany({
        where: { NOT: { id } },
        data: {
          ...(safeCover !== undefined && { coverImageUrl: safeCover }),
          ...(safeCouplePhoto !== undefined && { couplePhotoUrl: safeCouplePhoto }),
          ...(safeGroomPhoto !== undefined && { groomPhotoUrl: safeGroomPhoto }),
          ...(safeBridePhoto !== undefined && { bridePhotoUrl: safeBridePhoto }),
          ...(safeVenuePhoto !== undefined && { venuePhotoUrl: safeVenuePhoto }),
          ...(safeMapQr !== undefined && { mapQrUrl: safeMapQr }),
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

    revalidateTag("events");

    const leanUpdated = await fetchLeanDashboardEvent(session.userId, session.role === "SUPERADMIN");
    return NextResponse.json({ success: true, event: leanUpdated || updated });
  } catch (error) {
    console.error("Update event error:", error);
    return NextResponse.json({ error: "Failed to update event" }, { status: 500 });
  }
}
