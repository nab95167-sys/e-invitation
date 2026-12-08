import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const rawParams = await params;
    const slug = rawParams?.slug ? decodeURIComponent(rawParams.slug).trim().replace(/\s+/g, "") : "";

    // 1. Fetch event from DB
    let event = null;
    if (slug) {
      event = await prisma.event.findFirst({
        where: { slug: { equals: slug, mode: "insensitive" } },
        select: {
          coverImageUrl: true,
          couplePhotoUrl: true,
          groomPhotoUrl: true,
          bridePhotoUrl: true,
          groomName: true,
          brideName: true,
          theme: true,
        },
      });
    }

    if (!event) {
      event = await prisma.event.findFirst({
        where: {
          OR: [
            { slug: "hoeurn-phanith-and-seourr-sreynith" },
            { groomName: { contains: "ផានិត" } },
          ],
        },
        select: {
          coverImageUrl: true,
          couplePhotoUrl: true,
          groomPhotoUrl: true,
          bridePhotoUrl: true,
          groomName: true,
          brideName: true,
          theme: true,
        },
      });
    }

    if (!event) {
      event = await prisma.event.findFirst({
        select: {
          coverImageUrl: true,
          couplePhotoUrl: true,
          groomPhotoUrl: true,
          bridePhotoUrl: true,
          groomName: true,
          brideName: true,
          theme: true,
        },
      });
    }

    // 2. Select image candidate
    // Priority:
    // 1. themeConfig.socialSharePhoto (if explicitly designated)
    // 2. If themeConfig.socialShareSource === "couple": couplePhotoUrl -> coverImageUrl
    // 3. Default: coverImageUrl (Hero & 3D Envelope Gate Background) -> couplePhotoUrl
    // 4. Fallback: groomPhotoUrl / bridePhotoUrl -> public/og.jpg
    let themeConfig: any = {};
    if (event?.theme) {
      try {
        themeConfig = typeof event.theme === "string" ? JSON.parse(event.theme) : event.theme;
      } catch (e) {}
    }

    const rawImage =
      themeConfig?.socialSharePhoto ||
      (themeConfig?.socialShareSource === "couple"
        ? (event?.couplePhotoUrl || event?.coverImageUrl)
        : (event?.coverImageUrl || event?.couplePhotoUrl)) ||
      event?.groomPhotoUrl ||
      event?.bridePhotoUrl;

    if (rawImage) {
      // Case A: Base64 Data URL -> optimize to <=1200px JPEG for Telegram/Facebook crawlers
      if (rawImage.startsWith("data:")) {
        const match = rawImage.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          const contentType = match[1] || "image/jpeg";
          const base64Data = match[2];
          let buffer: Buffer = Buffer.from(base64Data, "base64");
          let outType = contentType;
          try {
            const sharp = (await import("sharp")).default;
            buffer = await sharp(buffer)
              .rotate()
              .resize({ width: 1200, withoutEnlargement: true, fit: "inside" })
              .jpeg({ quality: 82, mozjpeg: true })
              .toBuffer();
            outType = "image/jpeg";
          } catch {}
          return new Response(new Uint8Array(buffer), {
            status: 200,
            headers: {
              "Content-Type": outType,
              "Content-Length": buffer.length.toString(),
              "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400",
            },
          });
        }
      }

      // Case B: External HTTP / HTTPS URL
      if (rawImage.startsWith("http://") || rawImage.startsWith("https://")) {
        return NextResponse.redirect(rawImage, 302);
      }

      // Case C: Local file or uploaded asset (serve directly as 200 image response for Telegram and crawlers)
      if (rawImage.startsWith("/")) {
        try {
          const filePath = path.join(process.cwd(), "public", rawImage.replace(/^\/+/, ""));
          const buffer = await fs.readFile(filePath);
          const ext = path.extname(rawImage).toLowerCase();
          const contentType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
          return new Response(buffer, {
            status: 200,
            headers: {
              "Content-Type": contentType,
              "Content-Length": buffer.length.toString(),
              "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
            },
          });
        } catch {
          const origin = req.nextUrl.origin || "https://e-invitation-bice.vercel.app";
          return NextResponse.redirect(`${origin}${rawImage}`, 302);
        }
      }
    }

    // Fallback: User's default wedding portrait served directly
    try {
      const ogPath = path.join(process.cwd(), "public", "og.jpg");
      const buffer = await fs.readFile(ogPath);
      return new Response(buffer, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Content-Length": buffer.length.toString(),
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
        },
      });
    } catch {
      const origin = req.nextUrl.origin || "https://e-invitation-bice.vercel.app";
      return NextResponse.redirect(`${origin}/og.jpg`, 302);
    }
  } catch (error) {
    console.error("OG Image route error:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}
