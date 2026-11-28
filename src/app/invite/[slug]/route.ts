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
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.trim();
    const to = searchParams.get("to") || searchParams.get("guest");

    // 1. Fetch event from DB
    const includeQuery = {
      media: { orderBy: { sortOrder: "asc" as const } },
    };

    let event: any = null;
    if (slug) {
      event = await prisma.event.findFirst({
        where: { slug: { equals: slug, mode: "insensitive" } },
        include: includeQuery,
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
        orderBy: { updatedAt: "desc" },
        include: includeQuery,
      });
    }
    if (!event) {
      event = await prisma.event.findFirst({
        orderBy: { updatedAt: "desc" },
        include: includeQuery,
      });
    }

    // Ensure media items are always available from DB
    if (event && (!event.media || event.media.length === 0)) {
      event.media = await prisma.mediaItem.findMany({
        orderBy: { sortOrder: "asc" },
      });
    }

    // 2. Resolve guest name if available
    let guestName = to ? decodeURIComponent(to).trim() : "";
    let guestTable = "";
    let guestCategory = "";
    if (code) {
      try {
        const guest = await prisma.guest.findUnique({
          where: { invitationCode: code },
          select: { name: true, tableNumber: true, category: true },
        });
        if (guest?.name && !guestName) guestName = guest.name;
        if (guest?.tableNumber) guestTable = guest.tableNumber;
        if (guest?.category) guestCategory = guest.category;
      } catch (e) {
        console.warn("Guest lookup notice:", e);
      }
    }

    // 3. Read template public/raksmey/index.html
    const htmlPath = path.join(process.cwd(), "public", "raksmey", "index.html");
    let html = await fs.readFile(htmlPath, "utf-8");

    // 4. Construct dynamic titles and descriptions
    const groom = event?.groomName || "ហឿន ផានិត";
    const bride = event?.brideName || "សៀ ស្រីនិត";
    const venue = event?.venueName || "គេហដ្ឋានខាងស្រី (The Bride's House)";
    const couple = `${groom} & ${bride}`;

    let dateFormatted = "";
    if (event?.eventDate) {
      try {
        const d = new Date(event.eventDate);
        dateFormatted = d.toLocaleDateString("km-KH", {
          day: "numeric",
          month: "long",
          year: "numeric",
        });
      } catch (e) {}
    }

    const title = guestName
      ? `💌 លិខិតគោរពអញ្ជើញ៖ ${guestName} · ${couple}`
      : `សិរីសួស្តីអាពាហ៍ពិពាហ៍ · ${couple}`;

    const description = guestName
      ? `សូមគោរពអញ្ជើញ ${guestName} ចូលរួមពិធីសិរីសួស្តីអាពាហ៍ពិពាហ៍រវាង ${couple}${dateFormatted ? ` នៅថ្ងៃទី ${dateFormatted}` : ""}${venue ? ` ទីតាំង៖ ${venue}` : ""}`
      : `សូមគោរពអញ្ជើញចូលរួមពិធីសិរីសួស្តីអាពាហ៍ពិពាហ៍រវាង ${couple}${dateFormatted ? ` នៅថ្ងៃទី ${dateFormatted}` : ""}${venue ? ` ទីតាំង៖ ${venue}` : ""}`;

    // Resolve absolute image URL for Telegram, Facebook, Messenger
    const rawHost =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_URL ||
      "e-invitation-bice.vercel.app";

    let cleanHost = rawHost.split(",")[0].trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
    if (cleanHost.includes("localhost") && process.env.NODE_ENV === "production") {
      cleanHost = "e-invitation-bice.vercel.app";
    }
    const proto = cleanHost.includes("localhost") ? (req.headers.get("x-forwarded-proto") || "http") : "https";
    const origin = `${proto}://${cleanHost}`;

    const activeSlug = slug || event?.slug || "wedding";
    const eventVersion = event?.updatedAt ? new Date(event.updatedAt).getTime() : Date.now();

    let themeConfig: any = {};
    if (event?.theme) {
      try {
        themeConfig = typeof event.theme === "string" ? JSON.parse(event.theme) : event.theme;
      } catch (e) {}
    }

    const preferredImage =
      themeConfig?.socialSharePhoto ||
      (themeConfig?.socialShareSource === "couple"
        ? (event?.couplePhotoUrl || event?.coverImageUrl)
        : (event?.coverImageUrl || event?.couplePhotoUrl)) ||
      event?.groomPhotoUrl ||
      event?.bridePhotoUrl ||
      "/og.jpg";

    let ogImage: string;
    if (preferredImage.startsWith("data:")) {
      ogImage = `${origin}/api/og/${encodeURIComponent(activeSlug)}?v=${eventVersion}`;
    } else {
      ogImage = preferredImage.startsWith("/") ? `${origin}${preferredImage}` : preferredImage;
      ogImage = ogImage.includes("?") ? `${ogImage}&v=${eventVersion}` : `${ogImage}?v=${eventVersion}`;
    }

    // Always ensure HTTPS for social preview crawlers like Telegram
    if (!ogImage.startsWith("http://localhost")) {
      ogImage = ogImage.replace(/^http:\/\//i, "https://");
    }

    const canonicalUrl = `${origin}/invite/${encodeURIComponent(activeSlug)}${code ? `?code=${encodeURIComponent(code)}` : guestName ? `?to=${encodeURIComponent(guestName)}` : ""}`;

    // 5. Replace metadata tags in HTML head
    html = html.replace(/<title>.*?<\/title>/i, `<title>${title}</title>`);
    html = html.replace(/<meta name="description" content=".*?" \/>/i, `<meta name="description" content="${description}" />`);
    html = html.replace(/<meta property="og:title" content=".*?" \/>/i, `<meta property="og:title" content="${title}" />`);
    html = html.replace(/<meta property="og:description" content=".*?" \/>/i, `<meta property="og:description" content="${description}" />`);
    html = html.replace(
      /<meta property="og:image" content=".*?" \/>/i,
      `<meta property="og:image" content="${ogImage}" />\n  <meta property="og:image:secure_url" content="${ogImage}" />\n  <meta property="og:image:type" content="image/jpeg" />`
    );
    html = html.replace(/<meta property="og:url" content=".*?" \/>/i, `<meta property="og:url" content="${canonicalUrl}" />`);
    html = html.replace(/<meta name="twitter:title" content=".*?" \/>/i, `<meta name="twitter:title" content="${title}" />`);
    html = html.replace(/<meta name="twitter:description" content=".*?" \/>/i, `<meta name="twitter:description" content="${description}" />`);
    html = html.replace(/<meta name="twitter:image" content=".*?" \/>/i, `<meta name="twitter:image" content="${ogImage}" />`);

    // SSR Replacement for Footer Year from Dashboard Event Date
    if (event?.eventDate) {
      try {
        const d = new Date(event.eventDate);
        const kmDigits = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"];
        const yearKm = String(d.getFullYear()).replace(/[0-9]/g, (digit) => kmDigits[Number(digit)]);
        html = html.replace(/<span id="year"[^>]*>.*?<\/span>/gi, `<span id="year" data-date="year">${yearKm}</span>`);
      } catch (e) {}
    }

    // SSR Replacement for Groom and Bride English Names from Dashboard
    const groomEn = event?.groomNameEn || themeConfig?.groomNameEn || "Hoeurn Phanith";
    const brideEn = event?.brideNameEn || themeConfig?.brideNameEn || "Seourr Sreynith";
    html = html.replace(
      /<div class="person__en" data-name="groom-en">.*?<\/div>/gi,
      `<div class="person__en" data-name="groom-en">${groomEn}</div>`
    );
    html = html.replace(
      /<div class="person__en" data-name="bride-en">.*?<\/div>/gi,
      `<div class="person__en" data-name="bride-en">${brideEn}</div>`
    );
    html = html.replace(
      /<span id="names-en">.*?<\/span>/gi,
      `<span id="names-en">${groomEn}  &  ${brideEn}</span>`
    );

    // SSR Replacement for Cover and Couple Photos
    if (event?.coverImageUrl) {
      const cover = event.coverImageUrl;
      html = html.replace(
        /<img class="gate__bg-blur"[^>]*>/i,
        `<img class="gate__bg-blur" src="${cover}" alt="" />`
      );
      html = html.replace(
        /(<picture class="gate__bg-picture">)[\s\S]*?(<\/picture>)/i,
        `$1<img class="gate__bg-main" src="${cover}" srcset="${cover}" sizes="100vw" alt="" />$2`
      );
      html = html.replace(
        /<img class="hero__media-blur"[^>]*>/i,
        `<img class="hero__media-blur" src="${cover}" alt="" />`
      );
      html = html.replace(
        /(<div class="hero__media" id="hero-media">[\s\S]*?<picture>)[\s\S]*?(<\/picture>)/i,
        `$1<img src="${cover}" srcset="${cover}" sizes="100vw" alt="Wedding Cover" fetchpriority="high" />$2`
      );
      html = html.replace(
        /(<section class="pond"[^>]*>[\s\S]*?<picture>)[\s\S]*?(<\/picture>)/i,
        `$1<img class="pond__fallback" src="${cover}" srcset="${cover}" sizes="100vw" alt="Candles and lotus offerings on the pond" loading="lazy" id="pond-img" />$2`
      );
    }

    if (event?.couplePhotoUrl) {
      const couple = event.couplePhotoUrl;
      html = html.replace(
        /(<div class="scallop-frame" id="couple-frame">)[\s\S]*?(<\/div>)/i,
        `$1<img src="${couple}" srcset="${couple}" sizes="(max-width:860px) 86vw, 40vw" alt="Couple" loading="lazy" style="object-position:40% 50%" />$2`
      );
    }

    const archPhoto = event?.groomPhotoUrl || event?.bridePhotoUrl || event?.couplePhotoUrl;
    if (archPhoto) {
      html = html.replace(
        /(<div class="arch" data-parallax-wrap>)[\s\S]*?(<\/div>)/i,
        `$1<img src="${archPhoto}" srcset="${archPhoto}" sizes="(max-width: 860px) 78vw, 40vw" alt="Bride and Groom" loading="lazy" data-parallax />$2`
      );
    }

    // SSR Replacement for Custom Venue Map Location Photo
    if (event?.venuePhotoUrl) {
      const venueMapHtml = `<div class="custom-venue-photo-wrapper" style="position:relative;overflow:hidden;border-radius:14px;margin:0.5rem auto 0;box-shadow:0 8px 24px rgba(0,0,0,0.55);border:1.5px solid rgba(217,177,90,0.45);background:#0d0614;max-width:100%;">
        <a href="${event.googleMapsUrl || event.venuePhotoUrl}" target="_blank" rel="noopener" style="display:block;text-decoration:none;cursor:pointer;">
          <img data-custom-venue="true" src="${event.venuePhotoUrl}" alt="Venue Location Map" style="width:100%;height:auto;max-height:520px;object-fit:contain;display:block;margin:0 auto;" />
          <div style="position:absolute;bottom:10px;right:10px;background:rgba(19,6,36,0.85);border:1px solid rgba(217,177,90,0.5);border-radius:8px;padding:6px 12px;font-size:0.75rem;color:#fbefc0;display:flex;align-items:center;gap:6px;pointer-events:none;backdrop-filter:blur(6px);box-shadow:0 3px 10px rgba(0,0,0,0.45);">
            <svg viewBox="0 0 24 24" style="width:15px;height:15px;fill:currentColor;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
            <span style="font-family:var(--f-kh, sans-serif);font-weight:600;">ចុចដើម្បីបើកផែនទី</span>
          </div>
        </a>
      </div>`;
      html = html.replace('<div id="line-map"></div>', `<div id="line-map">${venueMapHtml}</div>`);
    }

    // SSR Replacement for Map QR Code
    if (event?.mapQrUrl) {
      const mapTarget = event.googleMapsUrl || event.mapQrUrl;
      html = html.replace(
        '<div id="venue-qr-block" style="display:none;',
        '<div id="venue-qr-block" style="display:block;'
      );
      html = html.replace('id="venue-qr-img" src=""', `id="venue-qr-img" src="${event.mapQrUrl}"`);
      html = html.replace('id="venue-qr-link" href="#"', `id="venue-qr-link" href="${mapTarget}"`);
      html = html.replace('id="venue-qr-btn" href="#"', `id="venue-qr-btn" href="${mapTarget}"`);
    }

    // SSR Replacement for Media Gallery Grid
    if (event?.media && Array.isArray(event.media) && event.media.length > 0) {
      const galleryItemsHtml = event.media.map((item: any) => {
        if (item.mediaType === "VIDEO") {
          return `<div style="position:relative;border-radius:18px;overflow:hidden;border:1.5px solid rgba(179,135,237,0.35);background:#1f0b38;aspect-ratio:3/4;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.5);">
            <video src="${item.url}" muted loop playsinline style="width:100%;height:100%;object-fit:cover"></video>
            <div style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.6);border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;color:#fbefc0;pointer-events:none">
              <svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:currentColor"><path d="M8 5v14l11-7z"/></svg>
            </div>
          </div>`;
        }
        return `<div style="position:relative;border-radius:18px;overflow:hidden;border:1.5px solid rgba(179,135,237,0.35);background:#1f0b38;aspect-ratio:3/4;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.5);">
          <img src="${item.url}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover" />
        </div>`;
      }).join("\n");

      html = html.replace(
        '<div class="gallery__grid" id="gallery-grid"></div>',
        `<div class="gallery__grid" id="gallery-grid" style="display:grid !important;grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));gap:1.4rem;padding:1.8rem 1rem;max-width:1200px;margin:0 auto;">${galleryItemsHtml}</div>`
      );
    }

    // 6. Preload SSR data into window.__SSR_EVENT__ and window.__SSR_GUEST_NAME__
    const ssrData = `<script>
      window.__SSR_SLUG__ = ${JSON.stringify(slug || "")};
      window.__SSR_EVENT__ = ${JSON.stringify(event || null)};
      window.__SSR_GUEST_NAME__ = ${JSON.stringify(guestName || "")};
      window.__SSR_GUEST_TABLE__ = ${JSON.stringify(guestTable || "")};
      window.__SSR_GUEST_CATEGORY__ = ${JSON.stringify(guestCategory || "")};
      window.__SSR_CODE__ = ${JSON.stringify(code || "")};
    </script>`;
    html = html.replace("</head>", `${ssrData}\n</head>`);

    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        Pragma: "no-cache",
        Expires: "0",
      },
    });
  } catch (error) {
    console.error("Invite route handler error:", error);
    // Fallback directly to static template if anything fails
    try {
      const htmlPath = path.join(process.cwd(), "public", "raksmey", "index.html");
      const html = await fs.readFile(htmlPath, "utf-8");
      return new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    } catch {
      return new NextResponse("Invitation could not be loaded.", { status: 500 });
    }
  }
}
