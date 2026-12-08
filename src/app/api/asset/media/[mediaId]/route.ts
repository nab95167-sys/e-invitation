import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  decodeDataUrl,
  parseAllowedWidth,
  serveOptimizedImage,
  serveRangeMedia,
} from "@/lib/asset-response";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ mediaId: string }> }
) {
  try {
    const { mediaId } = await params;
    if (!mediaId) {
      return new NextResponse("Not found", { status: 404 });
    }

    const item = await prisma.mediaItem.findUnique({
      where: { id: mediaId },
      select: { url: true, mediaType: true },
    });

    if (!item || !item.url) {
      return new NextResponse("Media not found", { status: 404 });
    }

    const rawUrl = item.url;
    if (
      rawUrl.startsWith("http://") ||
      rawUrl.startsWith("https://") ||
      rawUrl.startsWith("/")
    ) {
      return NextResponse.redirect(new URL(rawUrl, req.url), 302);
    }

    if (!rawUrl.startsWith("data:")) {
      return new NextResponse("Unsupported media format", { status: 400 });
    }

    const decoded = decodeDataUrl(rawUrl);
    if (!decoded) {
      return new NextResponse("Invalid media data URL", { status: 400 });
    }

    if (item.mediaType === "VIDEO" || decoded.mimeType.startsWith("video/")) {
      return serveRangeMedia(req, decoded.buffer, decoded.mimeType || "video/mp4");
    }

    const { searchParams } = new URL(req.url);
    const width = parseAllowedWidth(searchParams.get("w"), 800);

    return await serveOptimizedImage(req, decoded.buffer, decoded.mimeType, {
      width,
      quality: 70,
      maxBytes: 140 * 1024,
    });
  } catch (error) {
    console.error("Asset media route error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
