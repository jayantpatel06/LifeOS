const SAFE_ID = /^[\w-]+$/;

function parseHttpUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url;
  } catch {
    return null;
  }
}

export function parseTimestampSeconds(value) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
  if (!match || (!match[1] && !match[2] && !match[3])) return 0;
  return (
    Number(match[1] || 0) * 3600 +
    Number(match[2] || 0) * 60 +
    Number(match[3] || 0)
  );
}

export function parseYouTubeUrl(raw) {
  const url = parseHttpUrl(raw);
  if (!url) return null;

  const host = url.hostname.toLowerCase();
  const isShortHost = host === "youtu.be";
  const isYouTubeHost =
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "www.youtube-nocookie.com";

  if (!isShortHost && !isYouTubeHost) return null;

  const parts = url.pathname.split("/").filter(Boolean);
  let id = null;
  let listId = null;

  if (isShortHost) {
    id = parts[0] || null;
  } else if (parts[0] === "watch" || url.searchParams.has("v")) {
    id = url.searchParams.get("v");
  } else if (
    ["shorts", "embed", "live", "v"].includes(parts[0]) &&
    parts[1]
  ) {
    if (parts[1] === "videoseries") {
      listId = url.searchParams.get("list");
    } else {
      id = parts[1];
    }
  } else if (parts[0] === "playlist") {
    listId = url.searchParams.get("list");
  }

  const start = parseTimestampSeconds(
    url.searchParams.get("start") || url.searchParams.get("t"),
  );

  if (id && SAFE_ID.test(id)) {
    const embed = new URL(`https://www.youtube.com/embed/${id}`);
    if (start > 0) embed.searchParams.set("start", String(start));
    return { id, start, embedUrl: embed.toString() };
  }

  if (listId && SAFE_ID.test(listId)) {
    const embed = new URL("https://www.youtube.com/embed/videoseries");
    embed.searchParams.set("list", listId);
    return { id: null, listId, start: 0, embedUrl: embed.toString() };
  }

  return null;
}

export function parseInstagramUrl(raw) {
  const url = parseHttpUrl(raw);
  if (!url) return null;

  const host = url.hostname.toLowerCase();
  if (host !== "instagram.com" && host !== "www.instagram.com") return null;

  const parts = url.pathname.split("/").filter(Boolean);
  const kindIndex = parts.findIndex((p) =>
    ["p", "reel", "reels"].includes(p.toLowerCase()),
  );
  if (kindIndex === -1 || !parts[kindIndex + 1]) return null;

  const kind = parts[kindIndex].toLowerCase();
  const id = parts[kindIndex + 1];
  if (!SAFE_ID.test(id)) return null;

  const isReel = kind === "reel" || kind === "reels";
  const segment = isReel ? "reel" : "p";
  return {
    id,
    isReel,
    embedUrl: `https://www.instagram.com/${segment}/${id}/embed/`,
  };
}

export function isImageUrl(raw) {
  const url = parseHttpUrl(raw);
  if (!url) return false;
  return /\.(jpg|jpeg|png|gif|webp|avif|svg|bmp)$/i.test(url.pathname);
}

export function sanitizeLinkUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const url = new URL(candidate);
    if (!["http:", "https:", "mailto:", "tel:"].includes(url.protocol)) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function classifyClipboardText(raw) {
  const yt = parseYouTubeUrl(raw);
  if (yt) return { kind: "youtube", ...yt };

  const ig = parseInstagramUrl(raw);
  if (ig) return { kind: "instagram", ...ig };

  if (isImageUrl(raw)) return { kind: "image", src: raw.trim() };

  return null;
}
