import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  decodeDataUrl,
  parseAllowedWidth,
  serveOptimizedImage,
  serveRangeMedia,
} from "@/lib/asset-response";
import type { EventAssetField } from "@/lib/public-event";

export const dynamic = "force-dynamic";

const FIELD_COLUMN_MAP: Record<
  EventAssetField,
  | "coverImageUrl"
  | "couplePhotoUrl"
  | "groomPhotoUrl"
  | "bridePhotoUrl"
  | "venuePhotoUrl"
  | "mapQrUrl"
  | "musicUrl"
  | "bankAccountInfo"
  | "theme"
> = {
  cover: "coverImageUrl",
  couple: "couplePhotoUrl",
  groom: "groomPhotoUrl",
  bride: "bridePhotoUrl",
  venue: "venuePhotoUrl",
  mapqr: "mapQrUrl",
  music: "musicUrl",
  bankqr: "bankAccountInfo",
  social: "theme",
};

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; field: string }> }
) {
  try {
    const { id, field } = await params;
    const cleanField = field as EventAssetField;
    const column = FIELD_COLUMN_MAP[cleanField];

    if (!id || !column) {
      return new NextResponse("Not found", { status: 404 });
    }

    const event = await prisma.event.findUnique({
      where: { id },
      select: {
        [column]: true,
      },
    });

    if (!event) {
      return new NextResponse("Not found", { status: 404 });
    }

    let rawValue = (event as Record<string, unknown>)[column] as string | null | undefined;

    if (cleanField === "bankqr" && rawValue && rawValue.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawValue);
        rawValue = parsed?.qrImageUrl || null;
      } catch {
        rawValue = null;
      }
    } else if (cleanField === "social" && rawValue && rawValue.trim().startsWith("{")) {
      try {
        const parsed = JSON.parse(rawValue);
        rawValue = parsed?.socialSharePhoto || null;
      } catch {
        rawValue = null;
      }
    }

    if (!rawValue) {
      return new NextResponse("Asset not found", { status: 404 });
    }

    if (
      rawValue.startsWith("http://") ||
      rawValue.startsWith("https://") ||
      rawValue.startsWith("/")
    ) {
      return NextResponse.redirect(new URL(rawValue, req.url), 302);
    }

    if (!rawValue.startsWith("data:")) {
      return new NextResponse("Unsupported asset format", { status: 400 });
    }

    const decoded = decodeDataUrl(rawValue);
    if (!decoded) {
      return new NextResponse("Invalid data URL", { status: 400 });
    }

    if (cleanField === "music" || decoded.mimeType.startsWith("audio/")) {
      return serveRangeMedia(req, decoded.buffer, decoded.mimeType || "audio/mpeg");
    }

    const { searchParams } = new URL(req.url);
    const width = parseAllowedWidth(searchParams.get("w"), 1200);
    const preserveCrisp = cleanField === "mapqr" || cleanField === "bankqr";
    const quality = cleanField === "cover" || cleanField === "social" ? 74 : 72;

    return await serveOptimizedImage(req, decoded.buffer, decoded.mimeType, {
      width,
      quality,
      preserveCrisp,
      maxBytes: 280 * 1024,
    });
  } catch (error) {
    console.error("Asset event route error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
