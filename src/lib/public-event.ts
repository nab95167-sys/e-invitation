import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";

export const ASSET_DATA_MARKER = "__DATA_ASSET__";

export const EVENT_ASSET_FIELDS = [
  "cover",
  "couple",
  "groom",
  "bride",
  "venue",
  "mapqr",
  "bankqr",
  "social",
  "music",
] as const;

export type EventAssetField = (typeof EVENT_ASSET_FIELDS)[number];

export interface PublicMediaItem {
  id: string;
  eventId: string;
  title: string | null;
  mediaType: string;
  url: string;
  caption: string | null;
  category: string;
  sortOrder: number;
  createdAt: Date | string;
}

export interface PublicEventDTO {
  id: string;
  slug: string;
  title: string;
  groomName: string;
  groomNameEn: string | null;
  groomParents: string | null;
  brideName: string;
  brideNameEn: string | null;
  brideParents: string | null;
  quote: string | null;
  story: string | null;
  eventDate: Date | string;
  receptionTime: string | null;
  ceremonyTime: string | null;
  venueName: string;
  venueAddress: string;
  googleMapsUrl: string | null;
  coverImageUrl: string | null;
  groomPhotoUrl: string | null;
  bridePhotoUrl: string | null;
  couplePhotoUrl: string | null;
  venuePhotoUrl: string | null;
  mapQrUrl: string | null;
  theme: string;
  musicUrl: string | null;
  videoUrl: string | null;
  dressCode: string | null;
  bankAccountInfo: string | null;
  lunarDate: string | null;
  contacts: string | null;
  programme: string | null;
  isPublished: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
  media: PublicMediaItem[];
  _count?: {
    guests: number;
    wishes: number;
  };
}

export function isDataAssetPlaceholder(val: string | null | undefined): boolean {
  if (!val) return false;
  return val === ASSET_DATA_MARKER || val.startsWith("data:");
}

export function rewriteAssetUrl(
  raw: string | null | undefined,
  eventId: string,
  field: EventAssetField,
  ver: number,
  width?: number
): string | null {
  if (!raw) return null;
  if (isDataAssetPlaceholder(raw)) {
    const base = `/api/asset/event/${encodeURIComponent(eventId)}/${field}?v=${ver}`;
    return width ? `${base}&w=${width}` : base;
  }
  return raw;
}

export function rewriteMediaUrl(
  raw: string | null | undefined,
  mediaId: string,
  ver: number,
  width?: number
): string {
  if (!raw) return "";
  if (isDataAssetPlaceholder(raw)) {
    const base = `/api/asset/media/${encodeURIComponent(mediaId)}?v=${ver}`;
    return width ? `${base}&w=${width}` : base;
  }
  return raw;
}

export function appendWidthIfAsset(url: string | null | undefined, width: number): string {
  if (!url) return "";
  if (!url.startsWith("/api/asset/")) return url;
  if (/[?&]w=/.test(url)) {
    return url.replace(/([?&]w=)\d+/, `$1${width}`);
  }
  return url.includes("?") ? `${url}&w=${width}` : `${url}?w=${width}`;
}

export function sanitizeBankAccountInfo(
  raw: string | null | undefined,
  eventId: string,
  ver: number
): string | null {
  if (!raw) return raw ?? null;
  if (typeof raw === "string" && raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.qrImageUrl && isDataAssetPlaceholder(parsed.qrImageUrl)) {
        parsed.qrImageUrl = `/api/asset/event/${encodeURIComponent(eventId)}/bankqr?v=${ver}`;
        return JSON.stringify(parsed);
      }
    } catch {
      // Preserve malformed raw string if not valid JSON
    }
  }
  return raw;
}

export function sanitizeThemeJson(
  raw: string | null | undefined,
  eventId: string,
  ver: number
): string {
  if (!raw) return "royal_khmer_purple";
  if (typeof raw === "string" && raw.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.socialSharePhoto && isDataAssetPlaceholder(parsed.socialSharePhoto)) {
        parsed.socialSharePhoto = `/api/asset/event/${encodeURIComponent(eventId)}/social?v=${ver}`;
        return JSON.stringify(parsed);
      }
    } catch {
      // Preserve raw theme string if not JSON
    }
  }
  return raw;
}

type RawEventRow = Omit<PublicEventDTO, "media" | "_count">;

async function queryLeanEventRowBySlug(slug: string): Promise<RawEventRow | null> {
  const cleanSlug = slug.trim();

  if (cleanSlug) {
    const rows = await prisma.$queryRaw<RawEventRow[]>`
      SELECT
        id, slug, title, "groomName", "groomNameEn", "groomParents",
        "brideName", "brideNameEn", "brideParents", quote, story,
        "eventDate", "receptionTime", "ceremonyTime", "venueName", "venueAddress", "googleMapsUrl",
        CASE WHEN "coverImageUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "coverImageUrl" END AS "coverImageUrl",
        CASE WHEN "groomPhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "groomPhotoUrl" END AS "groomPhotoUrl",
        CASE WHEN "bridePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "bridePhotoUrl" END AS "bridePhotoUrl",
        CASE WHEN "couplePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "couplePhotoUrl" END AS "couplePhotoUrl",
        CASE WHEN "venuePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "venuePhotoUrl" END AS "venuePhotoUrl",
        CASE WHEN "mapQrUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "mapQrUrl" END AS "mapQrUrl",
        CASE WHEN "musicUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "musicUrl" END AS "musicUrl",
        theme, "videoUrl", "dressCode", "bankAccountInfo", "lunarDate", contacts, programme,
        "isPublished", "createdAt", "updatedAt"
      FROM "Event"
      WHERE LOWER(slug) = LOWER(${cleanSlug})
      LIMIT 1
    `;
    if (rows[0]) return rows[0];
  }

  const fallbackRows = await prisma.$queryRaw<RawEventRow[]>`
    SELECT
      id, slug, title, "groomName", "groomNameEn", "groomParents",
      "brideName", "brideNameEn", "brideParents", quote, story,
      "eventDate", "receptionTime", "ceremonyTime", "venueName", "venueAddress", "googleMapsUrl",
      CASE WHEN "coverImageUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "coverImageUrl" END AS "coverImageUrl",
      CASE WHEN "groomPhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "groomPhotoUrl" END AS "groomPhotoUrl",
      CASE WHEN "bridePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "bridePhotoUrl" END AS "bridePhotoUrl",
      CASE WHEN "couplePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "couplePhotoUrl" END AS "couplePhotoUrl",
      CASE WHEN "venuePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "venuePhotoUrl" END AS "venuePhotoUrl",
      CASE WHEN "mapQrUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "mapQrUrl" END AS "mapQrUrl",
      CASE WHEN "musicUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "musicUrl" END AS "musicUrl",
      theme, "videoUrl", "dressCode", "bankAccountInfo", "lunarDate", contacts, programme,
      "isPublished", "createdAt", "updatedAt"
    FROM "Event"
    WHERE slug = 'hoeurn-phanith-and-seourr-sreynith' OR "groomName" LIKE '%ផានិត%'
    ORDER BY "updatedAt" DESC
    LIMIT 1
  `;
  if (fallbackRows[0]) return fallbackRows[0];

  const anyRows = await prisma.$queryRaw<RawEventRow[]>`
    SELECT
      id, slug, title, "groomName", "groomNameEn", "groomParents",
      "brideName", "brideNameEn", "brideParents", quote, story,
      "eventDate", "receptionTime", "ceremonyTime", "venueName", "venueAddress", "googleMapsUrl",
      CASE WHEN "coverImageUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "coverImageUrl" END AS "coverImageUrl",
      CASE WHEN "groomPhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "groomPhotoUrl" END AS "groomPhotoUrl",
      CASE WHEN "bridePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "bridePhotoUrl" END AS "bridePhotoUrl",
      CASE WHEN "couplePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "couplePhotoUrl" END AS "couplePhotoUrl",
      CASE WHEN "venuePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "venuePhotoUrl" END AS "venuePhotoUrl",
      CASE WHEN "mapQrUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "mapQrUrl" END AS "mapQrUrl",
      CASE WHEN "musicUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "musicUrl" END AS "musicUrl",
      theme, "videoUrl", "dressCode", "bankAccountInfo", "lunarDate", contacts, programme,
      "isPublished", "createdAt", "updatedAt"
    FROM "Event"
    ORDER BY "updatedAt" DESC
    LIMIT 1
  `;
  return anyRows[0] ?? null;
}

export async function queryLeanMediaForEvent(eventId: string): Promise<PublicMediaItem[]> {
  let rows = await prisma.$queryRaw<PublicMediaItem[]>`
    SELECT
      id, "eventId", title, "mediaType", caption, category, "sortOrder", "createdAt",
      CASE WHEN url LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE url END AS url
    FROM "MediaItem"
    WHERE "eventId" = ${eventId}
    ORDER BY "sortOrder" ASC, "createdAt" DESC
  `;

  if (rows.length === 0) {
    rows = await prisma.$queryRaw<PublicMediaItem[]>`
      SELECT
        id, "eventId", title, "mediaType", caption, category, "sortOrder", "createdAt",
        CASE WHEN url LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE url END AS url
      FROM "MediaItem"
      ORDER BY "sortOrder" ASC, "createdAt" DESC
      LIMIT 50
    `;
  }

  return rows.map((m) => {
    const mVer = m.createdAt ? new Date(m.createdAt).getTime() : 1;
    return {
      ...m,
      url: rewriteMediaUrl(m.url, m.id, mVer),
    };
  });
}

export function transformLeanEventRow<T extends RawEventRow>(
  row: T,
  media: PublicMediaItem[],
  counts?: { guests: number; wishes: number }
): T & { media: PublicMediaItem[]; _count?: { guests: number; wishes: number } } {
  const ver = row.updatedAt ? new Date(row.updatedAt).getTime() : Date.now();
  return {
    ...row,
    coverImageUrl: rewriteAssetUrl(row.coverImageUrl, row.id, "cover", ver),
    couplePhotoUrl: rewriteAssetUrl(row.couplePhotoUrl, row.id, "couple", ver),
    groomPhotoUrl: rewriteAssetUrl(row.groomPhotoUrl, row.id, "groom", ver),
    bridePhotoUrl: rewriteAssetUrl(row.bridePhotoUrl, row.id, "bride", ver),
    venuePhotoUrl: rewriteAssetUrl(row.venuePhotoUrl, row.id, "venue", ver),
    mapQrUrl: rewriteAssetUrl(row.mapQrUrl, row.id, "mapqr", ver),
    musicUrl: rewriteAssetUrl(row.musicUrl, row.id, "music", ver),
    bankAccountInfo: sanitizeBankAccountInfo(row.bankAccountInfo, row.id, ver),
    theme: sanitizeThemeJson(row.theme, row.id, ver),
    media,
    ...(counts ? { _count: counts } : {}),
  };
}

export async function fetchLeanPublicEventUncached(slug: string): Promise<PublicEventDTO | null> {
  const row = await queryLeanEventRowBySlug(slug);
  if (!row) return null;

  const [media, guestsCount, wishesCount] = await Promise.all([
    queryLeanMediaForEvent(row.id),
    prisma.guest.count({ where: { eventId: row.id } }),
    prisma.wish.count({ where: { eventId: row.id } }),
  ]);

  return transformLeanEventRow(row, media, { guests: guestsCount, wishes: wishesCount });
}

export const getCachedPublicEvent = unstable_cache(
  async (slug: string) => fetchLeanPublicEventUncached(slug),
  ["public-event-by-slug"],
  { revalidate: 300, tags: ["events"] }
);

export type DashboardEventRow = RawEventRow & {
  userId: string;
  telegramBotToken: string | null;
  telegramChatId: string | null;
};

export async function fetchLeanDashboardEvent(
  userId: string | undefined,
  isSuperAdmin: boolean
): Promise<(DashboardEventRow & { media: PublicMediaItem[]; _count?: { guests: number; wishes: number } }) | null> {
  const rows = isSuperAdmin
    ? await prisma.$queryRaw<DashboardEventRow[]>`
        SELECT
          id, slug, title, "groomName", "groomNameEn", "groomParents",
          "brideName", "brideNameEn", "brideParents", quote, story,
          "eventDate", "receptionTime", "ceremonyTime", "venueName", "venueAddress", "googleMapsUrl",
          CASE WHEN "coverImageUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "coverImageUrl" END AS "coverImageUrl",
          CASE WHEN "groomPhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "groomPhotoUrl" END AS "groomPhotoUrl",
          CASE WHEN "bridePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "bridePhotoUrl" END AS "bridePhotoUrl",
          CASE WHEN "couplePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "couplePhotoUrl" END AS "couplePhotoUrl",
          CASE WHEN "venuePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "venuePhotoUrl" END AS "venuePhotoUrl",
          CASE WHEN "mapQrUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "mapQrUrl" END AS "mapQrUrl",
          CASE WHEN "musicUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "musicUrl" END AS "musicUrl",
          theme, "videoUrl", "dressCode", "bankAccountInfo", "lunarDate", contacts, programme,
          "telegramBotToken", "telegramChatId", "userId",
          "isPublished", "createdAt", "updatedAt"
        FROM "Event"
        ORDER BY "updatedAt" DESC
        LIMIT 1
      `
    : await prisma.$queryRaw<DashboardEventRow[]>`
        SELECT
          id, slug, title, "groomName", "groomNameEn", "groomParents",
          "brideName", "brideNameEn", "brideParents", quote, story,
          "eventDate", "receptionTime", "ceremonyTime", "venueName", "venueAddress", "googleMapsUrl",
          CASE WHEN "coverImageUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "coverImageUrl" END AS "coverImageUrl",
          CASE WHEN "groomPhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "groomPhotoUrl" END AS "groomPhotoUrl",
          CASE WHEN "bridePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "bridePhotoUrl" END AS "bridePhotoUrl",
          CASE WHEN "couplePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "couplePhotoUrl" END AS "couplePhotoUrl",
          CASE WHEN "venuePhotoUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "venuePhotoUrl" END AS "venuePhotoUrl",
          CASE WHEN "mapQrUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "mapQrUrl" END AS "mapQrUrl",
          CASE WHEN "musicUrl" LIKE 'data:%' THEN ${ASSET_DATA_MARKER} ELSE "musicUrl" END AS "musicUrl",
          theme, "videoUrl", "dressCode", "bankAccountInfo", "lunarDate", contacts, programme,
          "telegramBotToken", "telegramChatId", "userId",
          "isPublished", "createdAt", "updatedAt"
        FROM "Event"
        WHERE "userId" = ${userId || ""}
        ORDER BY "updatedAt" DESC
        LIMIT 1
      `;

  const row = rows[0];
  if (!row) return null;

  const [media, guestsCount, wishesCount] = await Promise.all([
    queryLeanMediaForEvent(row.id),
    prisma.guest.count({ where: { eventId: row.id } }),
    prisma.wish.count({ where: { eventId: row.id } }),
  ]);

  return transformLeanEventRow(row, media, { guests: guestsCount, wishes: wishesCount });
}
