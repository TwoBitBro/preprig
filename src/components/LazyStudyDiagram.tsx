"use client";

import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/api-url";

type DiagramResult = {
  imageUrl: string | null;
  title?: string;
  pageUrl?: string;
  source?: string;
};

function extractTopicQuery(content: string, fallbackPrompt: string): string {
  const headingMatch = content.match(/^#\s+([^\n#]{3,64})/m);
  if (headingMatch?.[1]) {
    return headingMatch[1].replace(/[*_`]/g, "").trim();
  }
  return fallbackPrompt.trim().slice(0, 64);
}

/**
 * Lazy-loads a real, labeled textbook diagram from Wikimedia Commons
 * AFTER the AI text answer has already rendered (0ms added to AI reply time).
 */
export default function LazyStudyDiagram({
  content,
  prompt = "",
  enabled = true,
}: {
  content: string;
  prompt?: string;
  enabled?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DiagramResult | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const query = extractTopicQuery(content, prompt);

  useEffect(() => {
    setResult(null);
    setImgFailed(false);
    if (!enabled || !query || query.length < 3) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let cancelled = false;
    // Defer fetch slightly so the written answer paints immediately first.
    const timer = window.setTimeout(() => {
      setLoading(true);
      void fetch(apiUrl(`/api/study-image?q=${encodeURIComponent(query)}`))
        .then((res) => (res.ok ? res.json() : { imageUrl: null }))
        .then((data: DiagramResult) => {
          if (cancelled) return;
          setResult(data?.imageUrl ? data : { imageUrl: null });
        })
        .catch(() => {
          if (!cancelled) setResult({ imageUrl: null });
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [enabled, query]);

  if (!enabled || imgFailed) return null;
  if (loading) {
    return (
      <div className="visual-study-card" style={{ padding: "10px 14px", fontSize: 12.5, opacity: 0.78 }} role="status">
        Finding labeled reference diagram…
      </div>
    );
  }
  if (!result?.imageUrl) return null;

  return (
    <figure className="visual-study-card" style={{ margin: "12px 0 0", overflow: "hidden" }}>
      <div className="visual-study-head">
        <span>Reference Diagram</span>
        <div className="visual-study-actions" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <small>{result.source || "Wikimedia Commons"}</small>
          {result.pageUrl && (
            <a
              href={result.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="visual-download-btn"
              style={{ textDecoration: "none" }}
            >
              Open
            </a>
          )}
        </div>
      </div>
      <div
        style={{
          background: "#ffffff",
          borderRadius: 12,
          padding: 8,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          marginTop: 8,
        }}
      >
        <img
          src={result.imageUrl}
          alt={result.title || query}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          style={{
            maxWidth: "100%",
            maxHeight: 360,
            width: "auto",
            height: "auto",
            objectFit: "contain",
            borderRadius: 8,
            display: "block",
          }}
        />
      </div>
      {result.title && (
        <figcaption style={{ fontSize: 12, opacity: 0.75, marginTop: 8, lineHeight: 1.35 }}>
          {result.title}
        </figcaption>
      )}
    </figure>
  );
}
