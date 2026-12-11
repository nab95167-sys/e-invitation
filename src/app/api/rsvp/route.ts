import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, sanitizeString } from "@/lib/security";
import { sendTelegramNotification } from "@/lib/telegram";
import { PUBLIC_RSVP_MAX_GUESTS, validateAttendeesCount } from "@/lib/rsvp-validation";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rate = checkRateLimit(`rsvp-${ip}`, 20, 60000);
    if (!rate.success) {
      return NextResponse.json(
        { error: "Too many RSVP updates. Please try again shortly." },
        { status: 429 }
      );
    }

    const { invitationCode, guestName, eventSlug, rsvpStatus, attendeesCount, dietaryRestrictions, notes } =
      await req.json();

    if (!rsvpStatus) {
      return NextResponse.json(
        { error: "RSVP status is required." },
        { status: 400 }
      );
    }

    if (!["ATTENDING", "DECLINED"].includes(rsvpStatus)) {
      return NextResponse.json(
        { error: "Invalid RSVP status. Must be ATTENDING or DECLINED." },
        { status: 400 }
      );
    }

    const normalizedCode = typeof invitationCode === "string" ? invitationCode.trim() : "";
    const normalizedSlug = typeof eventSlug === "string" ? eventSlug.trim() : "";
    const normalizedGuestName = typeof guestName === "string" ? guestName.trim() : "";

    let guest = null;
    if (normalizedCode) {
      const foundGuest = await prisma.guest.findUnique({
        where: { invitationCode: normalizedCode },
        include: {
          event: {
            select: { id: true, slug: true, isPublished: true },
          },
        },
      });
      if (!foundGuest) {
        return NextResponse.json(
          { error: "Valid invitation code is required." },
          { status: 404 }
        );
      }
      if (normalizedSlug && foundGuest.event?.slug !== normalizedSlug) {
        return NextResponse.json(
          { error: "Invitation code does not belong to this event." },
          { status: 404 }
        );
      }
      guest = foundGuest;
    }

    if (!guest && normalizedGuestName) {
      if (!normalizedSlug) {
        return NextResponse.json(
          { error: "Event identifier is required for RSVP." },
          { status: 400 }
        );
      }

      const event = await prisma.event.findUnique({
        where: { slug: normalizedSlug },
      });

      if (!event) {
        return NextResponse.json({ error: "Event not found." }, { status: 404 });
      }

      if (!event.isPublished) {
        return NextResponse.json(
          { error: "Public RSVP is not available for this event." },
          { status: 403 }
        );
      }

      const publicCountCheck = validateAttendeesCount(
        rsvpStatus,
        attendeesCount,
        PUBLIC_RSVP_MAX_GUESTS
      );
      if (!publicCountCheck.ok) {
        return NextResponse.json({ error: publicCountCheck.error }, { status: 400 });
      }

      const randomSuffix = Math.random().toString(36).substring(2, 7);
      const code = `guest-${randomSuffix}`;
      guest = await prisma.guest.create({
        data: {
          eventId: event.id,
          name: sanitizeString(normalizedGuestName),
          invitationCode: code,
          category: "General",
          maxGuests: PUBLIC_RSVP_MAX_GUESTS,
          rsvpStatus,
          attendeesCount: publicCountCheck.count,
          notes: sanitizeString(notes || ""),
          dietaryRestrictions: sanitizeString(dietaryRestrictions || ""),
          isOpened: true,
          openedAt: new Date(),
          viewsCount: 1,
        },
      });

      // Trigger Telegram instant alert
      const statusKh = rsvpStatus === "ATTENDING" ? `✅ ចូលរួម (${guest.attendeesCount} នាក់)` : "❌ មិនបានចូលរួម";
      sendTelegramNotification(
        `💌 <b>មានការឆ្លើយតប RSVP ថ្មី!</b>\n\n👤 ឈ្មោះភ្ញៀវ: <b>${guest.name}</b>\n📋 ស្ថានភាព: <b>${statusKh}</b>\n💬 ចំណាំ: ${guest.notes || "គ្មាន"}`,
        event.id
      ).catch(() => {});

      return NextResponse.json({
        success: true,
        message: rsvpStatus === "ATTENDING" ? "Thank you! Your RSVP is confirmed." : "Thank you for letting us know.",
        guest: {
          id: guest.id,
          name: guest.name,
          invitationCode: guest.invitationCode,
          maxGuests: guest.maxGuests,
          rsvpStatus: guest.rsvpStatus,
          attendeesCount: guest.attendeesCount,
          dietaryRestrictions: guest.dietaryRestrictions,
        },
      });
    }

    if (!guest) {
      return NextResponse.json(
        { error: "Valid invitation code or guest name is required." },
        { status: 404 }
      );
    }

    const countCheck = validateAttendeesCount(rsvpStatus, attendeesCount, guest.maxGuests);
    if (!countCheck.ok) {
      return NextResponse.json({ error: countCheck.error }, { status: 400 });
    }

    const updated = await prisma.guest.update({
      where: { id: guest.id },
      data: {
        rsvpStatus,
        attendeesCount: countCheck.count,
        dietaryRestrictions:
          dietaryRestrictions !== undefined
            ? sanitizeString(dietaryRestrictions || "")
            : guest.dietaryRestrictions,
        notes: notes !== undefined ? sanitizeString(notes || "") : guest.notes,
        isOpened: true,
        openedAt: guest.openedAt || new Date(),
        viewsCount: { increment: 1 },
      },
    });

    // Trigger Telegram instant alert
    const statusKh = rsvpStatus === "ATTENDING" ? `✅ ចូលរួម (${updated.attendeesCount} នាក់)` : "❌ មិនបានចូលរួម";
    sendTelegramNotification(
      `💌 <b>មានការឆ្លើយតប RSVP ថ្មី!</b>\n\n👤 ឈ្មោះភ្ញៀវ: <b>${updated.name}</b>\n📋 ស្ថានភាព: <b>${statusKh}</b>\n💬 ចំណាំ: ${updated.notes || "គ្មាន"}`,
      guest.eventId
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      message: rsvpStatus === "ATTENDING" ? "Thank you! Your RSVP is confirmed." : "Thank you for letting us know.",
      guest: {
        id: updated.id,
        name: updated.name,
        invitationCode: updated.invitationCode,
        maxGuests: updated.maxGuests,
        rsvpStatus: updated.rsvpStatus,
        attendeesCount: updated.attendeesCount,
        dietaryRestrictions: updated.dietaryRestrictions,
      },
    });
  } catch (error) {
    console.error("RSVP error:", error);
    return NextResponse.json(
      { error: "Failed to submit RSVP." },
      { status: 500 }
    );
  }
}
