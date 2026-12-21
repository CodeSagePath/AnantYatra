import { Request, Response } from 'express';
import { prisma } from '../prisma.js';
import { displayNameFromEmail, isPlausibleShareToken } from '../utils/share.js';
import { isShareActive } from '../utils/share-settings.js';

interface PreviewText {
  title: string;
  description: string;
  appPath: string;
}

const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://anantyatra.codesagepath.dev').replace(/\/+$/, '');
const NOT_FOUND_PREVIEW: PreviewText = {
  title: 'AnantYatra — road trip planner',
  description: 'This shared link is private or no longer available.',
  appPath: '/',
};

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] ?? ch);

const countStops = (waypointsJson: string): number => {
  try {
    const parsed: unknown = JSON.parse(waypointsJson);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
};

const readDistanceKm = (routeDataJson: string): number => {
  try {
    const distance = Number((JSON.parse(routeDataJson) as { distance?: unknown }).distance);
    return Number.isFinite(distance) ? Math.round(distance) : 0;
  } catch {
    return 0;
  }
};

export const buildPreviewHtml = ({ title, description, appPath }: PreviewText): string => {
  const appUrl = `${SITE_URL}${appPath}`;
  const [safeTitle, safeDescription, safeUrl] = [title, description, appUrl].map(escapeHtml);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${safeTitle}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="AnantYatra">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${safeUrl}">
<meta property="og:image" content="${SITE_URL}/og-image.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=${safeUrl}">
</head><body><a href="${safeUrl}">Open in AnantYatra</a></body></html>`;
};

const findTripPreview = async (token: string, now: Date): Promise<PreviewText | undefined> => {
  const route = await prisma.route.findUnique({ where: { shareToken: token }, include: { user: { select: { email: true } } } });
  if (!route || !isShareActive(route, now)) return undefined;
  const stops = countStops(route.waypoints);
  const km = readDistanceKm(route.routeData);
  return {
    title: `${route.name.slice(0, 80)} · AnantYatra`,
    description: `${stops} stops${km ? ` · ${km} km` : ''} · shared by ${displayNameFromEmail(route.user?.email)}`,
    appPath: `/?trip=${encodeURIComponent(token)}`,
  };
};

// The address is left out on purpose: preview services cache it, and the owner can't take a cached copy back.
const findCheckinPreview = async (token: string, now: Date): Promise<PreviewText | undefined> => {
  const checkin = await prisma.checkin.findUnique({ where: { shareToken: token } });
  if (!checkin || !isShareActive(checkin, now)) return undefined;
  return {
    title: 'Live check-in · AnantYatra',
    description: 'See where this traveller checked in.',
    appPath: `/?checkin=${encodeURIComponent(token)}`,
  };
};

const PREVIEW_FINDERS: Record<string, (token: string, now: Date) => Promise<PreviewText | undefined>> = {
  trip: findTripPreview,
  checkin: findCheckinPreview,
};

export const getSharePreview = async (req: Request, res: Response) => {
  const kind = String(req.params.kind ?? '').trim().toLowerCase();
  const token = req.params.token;
  const finder = PREVIEW_FINDERS[kind];
  res.type('html').setHeader('Cache-Control', 'public, max-age=300');
  if (!finder || !isPlausibleShareToken(token)) return res.status(404).send(buildPreviewHtml(NOT_FOUND_PREVIEW));
  try {
    const preview = await finder(token, new Date());
    if (!preview) return res.status(404).send(buildPreviewHtml(NOT_FOUND_PREVIEW));
    return res.send(buildPreviewHtml(preview));
  } catch (error) {
    console.error('share preview failed', error);
    return res.status(500).send(buildPreviewHtml(NOT_FOUND_PREVIEW));
  }
};

