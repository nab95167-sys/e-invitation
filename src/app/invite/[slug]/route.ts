import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { appendWidthIfAsset, getCachedPublicEvent } from "@/lib/public-event";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

let cachedTemplateHtml: string | null = null;

async function getTemplateHtml(): Promise<string> {
  if (process.env.NODE_ENV === "production" && cachedTemplateHtml) {
    return cachedTemplateHtml;
  }
  const htmlPath = path.join(process.cwd(), "public", "raksmey", "index.html");
  const html = await fs.readFile(htmlPath, "utf-8");
  if (process.env.NODE_ENV === "production") {
    cachedTemplateHtml = html;
  }
  return html;
}

function escapeAttr(val: string): string {
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj ?? null).replace(/</g, "\\u003c");
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const rawParams = await params;
    const slug = rawParams?.slug
      ? decodeURIComponent(rawParams.slug).trim().replace(/\s+/g, "")
      : "";
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.trim() || "";
    const to = searchParams.get("to") || searchParams.get("guest") || "";

    // 1. Run cached public event lookup, personalized guest lookup, and HTML template read in parallel
    const [event, guestRow, templateHtml] = await Promise.all([
      getCachedPublicEvent(slug),
      code
        ? prisma.guest
            .findUnique({
              where: { invitationCode: code },
              select: {
                id: true,
                name: true,
                tableNumber: true,
                category: true,
                maxGuests: true,
                attendeesCount: true,
                rsvpStatus: true,
              },
            })
            .catch((e) => {
              console.warn("Guest lookup notice:", e);
              return null;
            })
        : Promise.resolve(null),
      getTemplateHtml(),
    ]);

    let html = templateHtml;

    // 2. Resolve personalized guest fields and schedule non-blocking open tracking
    let guestName = to ? decodeURIComponent(to).trim() : "";
    let guestTable = "";
    let guestCategory = "";
    let ssrGuest: {
      name: string;
      category: string;
      tableNumber: string;
      maxGuests: number;
      attendeesCount: number;
      rsvpStatus: string;
    } | null = null;

    if (guestRow) {
      if (guestRow.name && !guestName) guestName = guestRow.name;
      if (guestRow.tableNumber) guestTable = guestRow.tableNumber;
      if (guestRow.category) guestCategory = guestRow.category;
      ssrGuest = {
        name: guestName || guestRow.name || "",
        category: guestRow.category || "VIP",
        tableNumber: guestRow.tableNumber || "",
        maxGuests: guestRow.maxGuests || 2,
        attendeesCount: guestRow.attendeesCount || 1,
        rsvpStatus: guestRow.rsvpStatus || "PENDING",
      };

      const guestId = guestRow.id;
      after(async () => {
        try {
          await prisma.guest.update({
            where: { id: guestId },
            data: {
              viewsCount: { increment: 1 },
              isOpened: true,
              openedAt: new Date(),
            },
          });
        } catch (e) {
          console.warn("Async guest view tracking notice:", e);
        }
      });
    }

    // 3. Construct dynamic titles and descriptions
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
      } catch {}
    }

    const title = guestName
      ? `💌 លិខិតគោរពអញ្ជើញ៖ ${guestName} · ${couple}`
      : `សិរីសួស្តីអាពាហ៍ពិពាហ៍ · ${couple}`;

    const description = guestName
      ? `សូមគោរពអញ្ជើញ ${guestName} ចូលរួមពិធីសិរីសួស្តីអាពាហ៍ពិពាហ៍រវាង ${couple}${dateFormatted ? ` នៅថ្ងៃទី ${dateFormatted}` : ""}${venue ? ` ទីតាំង៖ ${venue}` : ""}`
      : `សូមគោរពអញ្ជើញចូលរួមពិធីសិរីសួស្តីអាពាហ៍ពិពាហ៍រវាង ${couple}${dateFormatted ? ` នៅថ្ងៃទី ${dateFormatted}` : ""}${venue ? ` ទីតាំង៖ ${venue}` : ""}`;

    // Resolve absolute origin for Open Graph tags
    const rawHost =
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_URL ||
      "e-invitation-bice.vercel.app";

    let cleanHost = rawHost
      .split(",")[0]
      .trim()
      .replace(/^https?:\/\//, "")
      .replace(/\/+$/, "");
    if (cleanHost.includes("localhost") && process.env.NODE_ENV === "production") {
      cleanHost = "e-invitation-bice.vercel.app";
    }
    const proto = cleanHost.includes("localhost")
      ? req.headers.get("x-forwarded-proto") || "http"
      : "https";
    const origin = `${proto}://${cleanHost}`;

    const activeSlug = slug || event?.slug || "wedding";
    const eventVersion = event?.updatedAt
      ? new Date(event.updatedAt).getTime()
      : Date.now();

    let themeConfig: Record<string, any> = {};
    if (event?.theme) {
      try {
        themeConfig =
          typeof event.theme === "string" ? JSON.parse(event.theme) : event.theme;
      } catch {}
    }

    const preferredImage =
      themeConfig?.socialSharePhoto ||
      (themeConfig?.socialShareSource === "couple"
        ? event?.couplePhotoUrl || event?.coverImageUrl
        : event?.coverImageUrl || event?.couplePhotoUrl) ||
      event?.groomPhotoUrl ||
      event?.bridePhotoUrl ||
      "/og.jpg";

    let ogImage: string;
    if (
      preferredImage.startsWith("data:") ||
      preferredImage.startsWith("/api/asset/")
    ) {
      ogImage = `${origin}/api/og/${encodeURIComponent(activeSlug)}?v=${eventVersion}`;
    } else {
      ogImage = preferredImage.startsWith("/")
        ? `${origin}${preferredImage}`
        : preferredImage;
      ogImage = ogImage.includes("?")
        ? `${ogImage}&v=${eventVersion}`
        : `${ogImage}?v=${eventVersion}`;
    }

    if (!ogImage.startsWith("http://localhost")) {
      ogImage = ogImage.replace(/^http:\/\//i, "https://");
    }

    const canonicalUrl = `${origin}/invite/${encodeURIComponent(activeSlug)}${
      code
        ? `?code=${encodeURIComponent(code)}`
        : guestName
          ? `?to=${encodeURIComponent(guestName)}`
          : ""
    }`;

    // 4. Replace metadata tags in HTML head (using callback replacers to avoid $ substitution bugs)
    const safeTitle = escapeAttr(title);
    const safeDesc = escapeAttr(description);
    const safeOgImage = escapeAttr(ogImage);
    const safeCanonical = escapeAttr(canonicalUrl);

    html = html.replace(/<title>.*?<\/title>/i, () => `<title>${safeTitle}</title>`);
    html = html.replace(
      /<meta name="description" content=".*?" \/>/i,
      () => `<meta name="description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta property="og:title" content=".*?" \/>/i,
      () => `<meta property="og:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta property="og:description" content=".*?" \/>/i,
      () => `<meta property="og:description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta property="og:image" content=".*?" \/>/i,
      () =>
        `<meta property="og:image" content="${safeOgImage}" />\n  <meta property="og:image:secure_url" content="${safeOgImage}" />\n  <meta property="og:image:type" content="image/jpeg" />`
    );
    html = html.replace(
      /<meta property="og:url" content=".*?" \/>/i,
      () => `<meta property="og:url" content="${safeCanonical}" />`
    );
    html = html.replace(
      /<meta name="twitter:title" content=".*?" \/>/i,
      () => `<meta name="twitter:title" content="${safeTitle}" />`
    );
    html = html.replace(
      /<meta name="twitter:description" content=".*?" \/>/i,
      () => `<meta name="twitter:description" content="${safeDesc}" />`
    );
    html = html.replace(
      /<meta name="twitter:image" content=".*?" \/>/i,
      () => `<meta name="twitter:image" content="${safeOgImage}" />`
    );

    // SSR Replacement for Footer Year from Dashboard Event Date
    if (event?.eventDate) {
      try {
        const d = new Date(event.eventDate);
        const kmDigits = ["០", "១", "២", "៣", "៤", "៥", "៦", "៧", "៨", "៩"];
        const yearKm = String(d.getFullYear()).replace(
          /[0-9]/g,
          (digit) => kmDigits[Number(digit)]
        );
        html = html.replace(
          /<span id="year"[^>]*>.*?<\/span>/gi,
          () => `<span id="year" data-date="year">${yearKm}</span>`
        );
      } catch {}
    }

    // SSR Replacement for Groom and Bride English Names
    const groomEn =
      event?.groomNameEn || themeConfig?.groomNameEn || "Hoeurn Phanith";
    const brideEn =
      event?.brideNameEn || themeConfig?.brideNameEn || "Seourr Sreynith";
    html = html.replace(
      /<div class="person__en" data-name="groom-en">.*?<\/div>/gi,
      () => `<div class="person__en" data-name="groom-en">${escapeAttr(groomEn)}</div>`
    );
    html = html.replace(
      /<div class="person__en" data-name="bride-en">.*?<\/div>/gi,
      () => `<div class="person__en" data-name="bride-en">${escapeAttr(brideEn)}</div>`
    );
    html = html.replace(
      /<span id="names-en">.*?<\/span>/gi,
      () => `<span id="names-en">${escapeAttr(groomEn)}  &  ${escapeAttr(brideEn)}</span>`
    );

    // 5. SSR Replacement for Cover, Couple, Arch, Venue, QR, and Gallery Photos using responsive widths
    if (event?.coverImageUrl) {
      const coverMain = escapeAttr(appendWidthIfAsset(event.coverImageUrl, 1200));
      const coverBlur = escapeAttr(appendWidthIfAsset(event.coverImageUrl, 480));
      const coverPond = escapeAttr(appendWidthIfAsset(event.coverImageUrl, 800));

      // Replace unused default mobile hero preload with actual cover preload
      html = html.replace(
        /<link rel="preload" as="image"[^>]*>/i,
        () => `<link rel="preload" as="image" href="${coverMain}" fetchpriority="high" />`
      );
      html = html.replace(
        /<img class="gate__bg-blur"[^>]*>/i,
        () => `<img class="gate__bg-blur" src="${coverBlur}" alt="" decoding="async" />`
      );
      html = html.replace(
        /(<picture class="gate__bg-picture">)[\s\S]*?(<\/picture>)/i,
        (_, open, close) =>
          `${open}<img class="gate__bg-main" src="${coverMain}" alt="" fetchpriority="high" decoding="async" />${close}`
      );
      html = html.replace(
        /<img class="hero__media-blur"[^>]*>/i,
        () => `<img class="hero__media-blur" src="${coverBlur}" alt="" decoding="async" />`
      );
      html = html.replace(
        /(<div class="hero__media" id="hero-media">[\s\S]*?<picture>)[\s\S]*?(<\/picture>)/i,
        (_, open, close) =>
          `${open}<img src="${coverMain}" alt="Wedding Cover" fetchpriority="high" decoding="async" />${close}`
      );
      html = html.replace(
        /(<section class="pond"[^>]*>[\s\S]*?<picture>)[\s\S]*?(<\/picture>)/i,
        (_, open, close) =>
          `${open}<img class="pond__fallback" src="${coverPond}" alt="Candles and lotus offerings on the pond" loading="lazy" decoding="async" id="pond-img" />${close}`
      );
    }

    if (event?.couplePhotoUrl) {
      const couple = escapeAttr(appendWidthIfAsset(event.couplePhotoUrl, 800));
      html = html.replace(
        /(<div class="scallop-frame" id="couple-frame">)[\s\S]*?(<\/div>)/i,
        (_, open, close) =>
          `${open}<img src="${couple}" alt="Couple" loading="lazy" decoding="async" style="object-position:40% 50%" />${close}`
      );
    }

    const rawArchPhoto =
      event?.groomPhotoUrl || event?.bridePhotoUrl || event?.couplePhotoUrl;
    if (rawArchPhoto) {
      const archPhoto = escapeAttr(appendWidthIfAsset(rawArchPhoto, 800));
      html = html.replace(
        /(<div class="arch" data-parallax-wrap>)[\s\S]*?(<\/div>)/i,
        (_, open, close) =>
          `${open}<img src="${archPhoto}" alt="Bride and Groom" loading="lazy" decoding="async" data-parallax />${close}`
      );
    }

    if (event?.venuePhotoUrl) {
      const venuePhoto = escapeAttr(appendWidthIfAsset(event.venuePhotoUrl, 800));
      const venueHref = escapeAttr(event.googleMapsUrl || venuePhoto);
      const venueMapHtml = `<div class="custom-venue-photo-wrapper" style="position:relative;overflow:hidden;border-radius:14px;margin:0.5rem auto 0;box-shadow:0 8px 24px rgba(0,0,0,0.45);border:1.5px solid var(--foil, #d9b15a);background:var(--night, #0e051c);max-width:100%;">
        <a href="${venueHref}" target="_blank" rel="noopener" style="display:block;text-decoration:none;cursor:pointer;">
          <img data-custom-venue="true" src="${venuePhoto}" alt="Venue Location Map" loading="lazy" decoding="async" style="width:100%;height:auto;max-height:520px;object-fit:contain;display:block;margin:0 auto;" />
          <div style="position:absolute;bottom:10px;right:10px;background:var(--bg, rgba(37,14,68,0.9));border:1px solid var(--foil, #d9b15a);border-radius:8px;padding:6px 12px;font-size:0.75rem;color:var(--foil-hi, #fbefc0);display:flex;align-items:center;gap:6px;pointer-events:none;backdrop-filter:blur(6px);box-shadow:0 3px 10px rgba(0,0,0,0.45);">
            <svg viewBox="0 0 24 24" style="width:15px;height:15px;fill:currentColor;"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>
            <span style="font-family:var(--f-kh, sans-serif);font-weight:600;">ចុចដើម្បីបើកផែនទី</span>
          </div>
        </a>
      </div>`;
      html = html.replace(
        '<figure class="paper venue__card" id="venue-card" style="display:none">',
        () => '<figure class="paper venue__card" id="venue-card">'
      );
      html = html.replace(
        '<div id="line-map"></div>',
        () => `<div id="line-map">${venueMapHtml}</div>`
      );
    }

    if (event?.mapQrUrl) {
      const mapQr = escapeAttr(event.mapQrUrl);
      const mapTarget = escapeAttr(event.googleMapsUrl || mapQr);
      html = html.replace(
        '<div id="venue-qr-block" style="display:none;',
        () => '<div id="venue-qr-block" style="display:block;'
      );
      html = html.replace(
        'id="venue-qr-img" src=""',
        () => `id="venue-qr-img" src="${mapQr}" loading="lazy" decoding="async"`
      );
      html = html.replace(
        'id="venue-qr-link" href="#"',
        () => `id="venue-qr-link" href="${mapTarget}"`
      );
      html = html.replace(
        'id="venue-qr-btn" href="#"',
        () => `id="venue-qr-btn" href="${mapTarget}"`
      );
    }

    if (event?.media && Array.isArray(event.media) && event.media.length > 0) {
      const galleryItemsHtml = event.media
        .map((item) => {
          if (item.mediaType === "VIDEO") {
            const vUrl = escapeAttr(item.url);
            return `<div style="position:relative;border-radius:18px;overflow:hidden;border:1.5px solid var(--foil, #d9b15a);background:var(--night, #0e051c);aspect-ratio:3/4;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.5);">
              <video src="${vUrl}" preload="none" muted loop playsinline style="width:100%;height:100%;object-fit:cover"></video>
              <div style="position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.6);border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;color:#fbefc0;pointer-events:none">
                <svg viewBox="0 0 24 24" style="width:16px;height:16px;fill:currentColor"><path d="M8 5v14l11-7z"/></svg>
              </div>
            </div>`;
          }
          const thumbUrl = escapeAttr(appendWidthIfAsset(item.url, 640));
          return `<div style="position:relative;border-radius:18px;overflow:hidden;border:1.5px solid var(--foil, #d9b15a);background:var(--night, #0e051c);aspect-ratio:3/4;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.5);">
            <img src="${thumbUrl}" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover" onerror="var p=this.parentElement;if(p)p.style.display='none';" />
          </div>`;
        })
        .join("\n");

      html = html.replace(
        '<div class="gallery__grid" id="gallery-grid"></div>',
        () =>
          `<div class="gallery__grid" id="gallery-grid" style="display:grid !important;grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));gap:1.4rem;padding:1.8rem 1rem;max-width:1200px;margin:0 auto;">${galleryItemsHtml}</div>`
      );
    }

    // 6. Embed lean SSR data (zero Base64 blobs, zero sensitive credentials)
    const ssrData = `<script>
      window.__SSR_SLUG__ = ${safeJsonForScript(slug || "")};
      window.__SSR_EVENT__ = ${safeJsonForScript(event || null)};
      window.__SSR_GUEST__ = ${safeJsonForScript(ssrGuest)};
      window.__SSR_GUEST_NAME__ = ${safeJsonForScript(guestName || "")};
      window.__SSR_GUEST_TABLE__ = ${safeJsonForScript(guestTable || "")};
      window.__SSR_GUEST_CATEGORY__ = ${safeJsonForScript(guestCategory || "")};
      window.__SSR_CODE__ = ${safeJsonForScript(code || "")};
      try {
        if (window.__SSR_EVENT__) {
          window.__activeEventData = window.__SSR_EVENT__;
          if (window.__SSR_EVENT__.theme && typeof window.applyThemePalette === 'function') {
            window.applyThemePalette(window.__SSR_EVENT__.theme);
          }
        }
      } catch (e) {}
    </script>`;
    html = html.replace("</head>", () => `${ssrData}\n</head>`);

    const isPersonalized = Boolean(code || to);
    const cacheHeader = isPersonalized
      ? "private, no-store, no-cache, must-revalidate"
      : "public, s-maxage=60, stale-while-revalidate=300";

    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": cacheHeader,
      },
    });
  } catch (error) {
    console.error("Invite route handler error:", error);
    try {
      const html = await getTemplateHtml();
      return new NextResponse(html, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    } catch {
      return new NextResponse("Invitation could not be loaded.", { status: 500 });
    }
  }
}
