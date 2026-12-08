import { NextRequest, NextResponse } from "next/server";

const ALLOWED_WIDTHS = [480, 640, 800, 1200, 1600] as const;

export function parseAllowedWidth(raw: string | null, defaultWidth?: number): number | undefined {
  if (!raw) return defaultWidth;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return defaultWidth;
  // Snap to closest allowlisted discrete width to avoid unbounded cache variants
  for (const w of ALLOWED_WIDTHS) {
    if (num <= w) return w;
  }
  return ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
}

export function decodeDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(5, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const isBase64 = header.includes(";base64");
  const mimeType = (header.split(";")[0] || "application/octet-stream").trim().toLowerCase();
  const buffer = isBase64
    ? Buffer.from(body, "base64")
    : Buffer.from(decodeURIComponent(body), "utf8");
  return { mimeType, buffer };
}

export function serveRangeMedia(req: NextRequest, buffer: Buffer, mimeType: string): NextResponse {
  const total = buffer.length;
  const rangeHeader = req.headers.get("range");
  const baseHeaders: Record<string, string> = {
    "Content-Type": mimeType || "audio/mpeg",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
  };

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
      if (start >= total || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            ...baseHeaders,
            "Content-Range": `bytes */${total}`,
          },
        });
      }
      const chunk = buffer.subarray(start, end + 1);
      return new NextResponse(new Uint8Array(chunk), {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${total}`,
          "Content-Length": String(chunk.length),
        },
      });
    }
  }

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(total),
    },
  });
}

export async function serveOptimizedImage(
  req: NextRequest,
  buffer: Buffer,
  mimeType: string,
  opts: {
    width?: number;
    quality?: number;
    preserveCrisp?: boolean;
    maxBytes?: number;
  } = {}
): Promise<NextResponse> {
  const immutableCache = "public, max-age=31536000, s-maxage=31536000, immutable";

  if (mimeType.includes("svg") || mimeType.includes("gif")) {
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.length),
        "Cache-Control": immutableCache,
      },
    });
  }

  // Keep small QR codes ultra-crisp without lossy re-encoding
  if (opts.preserveCrisp && buffer.length <= 120 * 1024) {
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType || "image/png",
        "Content-Length": String(buffer.length),
        "Cache-Control": immutableCache,
      },
    });
  }

  const accept = req.headers.get("accept") || "";
  const wantsWebp = accept.includes("image/webp");
  const targetWidth = opts.width ?? 1200;
  let quality = opts.quality ?? 74;

  try {
    const sharp = (await import("sharp")).default;
    const resizedBuffer = await sharp(buffer)
      .rotate()
      .resize({
        width: targetWidth,
        withoutEnlargement: true,
        fit: "inside",
      })
      .toBuffer();

    const encode = async (q: number) => {
      if (wantsWebp) {
        return {
          outBuffer: await sharp(resizedBuffer)
            .webp(opts.preserveCrisp ? { lossless: true } : { quality: q, effort: 4 })
            .toBuffer(),
          outMime: "image/webp",
        };
      }
      if (opts.preserveCrisp) {
        return {
          outBuffer: await sharp(resizedBuffer).png({ compressionLevel: 9 }).toBuffer(),
          outMime: "image/png",
        };
      }
      return {
        outBuffer: await sharp(resizedBuffer)
          .jpeg({ quality: Math.min(84, q + 2), mozjpeg: true })
          .toBuffer(),
        outMime: "image/jpeg",
      };
    };

    let { outBuffer, outMime } = await encode(quality);

    // Ensure strict target byte budgets (e.g. cover < 300KB, gallery < 150KB) when specified
    if (!opts.preserveCrisp && opts.maxBytes && outBuffer.length > opts.maxBytes) {
      for (const fallbackQ of [quality - 12, quality - 24]) {
        if (fallbackQ < 45) break;
        const retry = await encode(fallbackQ);
        outBuffer = retry.outBuffer;
        outMime = retry.outMime;
        if (outBuffer.length <= opts.maxBytes) break;
      }
    }

    return new NextResponse(new Uint8Array(outBuffer), {
      status: 200,
      headers: {
        "Content-Type": outMime,
        "Content-Length": String(outBuffer.length),
        "Vary": "Accept",
        "Cache-Control": immutableCache,
      },
    });
  } catch {
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType || "image/jpeg",
        "Content-Length": String(buffer.length),
        "Vary": "Accept",
        "Cache-Control": immutableCache,
      },
    });
  }
}
