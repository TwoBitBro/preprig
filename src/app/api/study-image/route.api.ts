import { NextResponse, type NextRequest } from "next/server";
import { buildApiCorsHeaders, preflightResponse } from "../../../lib/api-cors";

export const dynamic = "force-dynamic";

type WikiPage = {
  title?: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    mime?: string;
    width?: number;
    height?: number;
    descriptionurl?: string;
  }>;
};

type WikiResponse = {
  query?: {
    pages?: Record<string, WikiPage>;
  };
};

const BLOCKED_TITLE_RE = /\b(logo|icon|flag|coat\s+of\s+arms|seal|stamp|map|locator|portrait|signature|badge|medal|coin|emblem|banner|poster|cover|book|chart\s+of|graph\s+of|statistics)\b/i;

function cleanQuery(raw: string): string {
  return raw
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\b(explain|describe|tell\s+me\s+about|what\s+is|what\s+are|how\s+does|how\s+do|draw|make|create|show|give\s+me|a|an|the|diagram|mind\s*map|flowchart|cheat\s*sheet|summary|summarize|notes|questions|please|in\s+detail|step\s+by\s+step|simple|easy|with|label|labeled|labelled|image|picture)\b/gi, " ")
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64);
}

export async function OPTIONS(request: NextRequest) {
  return preflightResponse(request, "GET, OPTIONS");
}

export async function GET(request: NextRequest) {
  const cors = buildApiCorsHeaders(request, "GET, OPTIONS");
  const rawQuery = request.nextUrl.searchParams.get("q") || "";
  const cleaned = cleanQuery(rawQuery);

  if (cleaned.length < 2) {
    return NextResponse.json({ imageUrl: null }, { headers: cors });
  }

  const endpoint =
    "https://commons.wikimedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      format: "json",
      origin: "*",
      generator: "search",
      gsrnamespace: "6",
      gsrlimit: "8",
      gsrsearch: `${cleaned} diagram`,
      prop: "imageinfo",
      iiprop: "url|mime|size",
      iiurlwidth: "960",
    }).toString();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    let response: Response;
    try {
      response = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          "User-Agent": "StudentOS/1.0 (https://sakaluosstudent.vercel.app; educational diagram lookup)",
        },
        next: { revalidate: 86400 },
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      return NextResponse.json({ imageUrl: null }, { headers: cors });
    }

    const data = (await response.json()) as WikiResponse;
    const pages = Object.values(data.query?.pages ?? {});

    // Score candidates to prefer clean SVG/PNG textbook diagrams with balanced aspect ratio.
    let best: { score: number; imageUrl: string; title: string; pageUrl: string } | null = null;
    for (const page of pages) {
      const info = page.imageinfo?.[0];
      const title = (page.title || "").replace(/^File:/i, "");
      if (!info || !title) continue;
      if (BLOCKED_TITLE_RE.test(title)) continue;

      const mime = info.mime || "";
      if (!["image/svg+xml", "image/png", "image/jpeg", "image/webp"].includes(mime)) continue;

      const w = info.width || 0;
      const h = info.height || 0;
      if (w < 260 || h < 180) continue;
      const ratio = w / h;
      if (ratio > 3.2 || ratio < 0.35) continue;

      const imageUrl = info.thumburl || info.url || "";
      if (!imageUrl || !imageUrl.startsWith("https://")) continue;

      let score = 0;
      if (mime === "image/svg+xml") score += 4;
      else if (mime === "image/png") score += 2;
      if (/\b(diagram|structure|cycle|anatomy|system|process|labeled|labelled)\b/i.test(title)) score += 3;
      if (title.toLowerCase().includes(cleaned.toLowerCase())) score += 3;
      if (/\ben\b/i.test(title)) score += 1;

      if (!best || score > best.score) {
        best = {
          score,
          imageUrl,
          title: title.replace(/\.(svg|png|jpe?g|webp)$/i, "").replace(/_/g, " "),
          pageUrl: info.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title)}`,
        };
      }
    }

    if (!best) {
      // Fallback only when no existing Wikimedia Commons diagram matches:
      // Return a lazy-loaded free AI-generated educational diagram URL (no API key required).
      const genPrompt = `Clean labeled educational textbook diagram of ${cleaned}, white background, crisp flat vector illustration, clear scientific labels, no watermark`;
      const fallbackUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(genPrompt)}?width=960&height=600&nologo=true`;
      return NextResponse.json(
        {
          imageUrl: fallbackUrl,
          title: `${cleaned} (generated diagram — double-check labels)`,
          pageUrl: fallbackUrl,
          source: "AI-generated",
        },
        { headers: { ...cors, "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
      );
    }

    return NextResponse.json(
      {
        imageUrl: best.imageUrl,
        title: best.title,
        pageUrl: best.pageUrl,
        source: "Wikimedia Commons",
      },
      { headers: { ...cors, "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch {
    return NextResponse.json({ imageUrl: null }, { headers: cors });
  }
}
