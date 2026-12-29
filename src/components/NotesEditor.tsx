"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { makeSafeId } from "@/lib/safe-id";

type NoteRecord = StoredRecord & {
  title: string;
  content: string;
  tags: string[];
  pinned?: boolean;
};

type NoteFilter = "all" | "pinned" | "tagged";

function formatShortDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function NotesEditor() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [preview, setPreview] = useState(false);
  const [mobileListOpen, setMobileListOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const saveTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    void listRecords<NoteRecord>("notes").then((rows) => {
      const sorted = rows.sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "")
      );
      setNotes(sorted);
      if (sorted.length) setActiveId(sorted[0].id);
    }).catch(() => undefined);
  }, []);

  const active = useMemo(() => notes.find((n) => n.id === activeId) || null, [notes, activeId]);

  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);
  const taggedCount = useMemo(() => notes.filter((n) => (n.tags || []).length > 0).length, [notes]);

  const visible = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return [...notes]
      .sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "")
      )
      .filter((n) => {
        if (filter === "pinned" && !n.pinned) return false;
        if (filter === "tagged" && !(n.tags || []).length) return false;
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [notes, debouncedSearch, filter]);

  async function createNote() {
    const record: NoteRecord = {
      id: makeSafeId("note"),
      title: "Untitled note",
      content: "",
      tags: [],
      pinned: false,
      createdAt: new Date().toISOString(),
    };
    const saved = await putRecord("notes", record);
    setNotes((current) => [saved, ...current]);
    setActiveId(saved.id);
    setPreview(false);
    setMobileListOpen(false);
  }

  function updateActive(patch: Partial<NoteRecord>) {
    if (!active) return;
    const updated = { ...active, ...patch, updatedAt: new Date().toISOString() };
    setNotes((current) => current.map((n) => (n.id === updated.id ? updated : n)));
    setSaveState("saving");
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void putRecord("notes", updated)
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("idle"));
    }, 350);
  }

  async function removeActive() {
    if (!active) return;
    if (!window.confirm(`Delete note "${active.title}"? This cannot be undone.`)) return;
    await deleteRecord("notes", active.id);
    const next = notes.filter((n) => n.id !== active.id);
    setNotes(next);
    setActiveId(next[0]?.id || "");
  }

  function insertSnippet(snippet: string) {
    if (!active) return;
    const next = active.content ? `${active.content}\n${snippet}` : snippet;
    updateActive({ content: next });
    setPreview(false);
  }

  function exportMarkdown() {
    if (!active) return;
    const safeName =
      (active.title || "note")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "note";
    const body = `# ${active.title || "Untitled note"}\n\n${
      active.tags?.length ? `Tags: ${active.tags.join(", ")}\n\n` : ""
    }${active.content}`;
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${safeName}.md`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function removeTag(tagToRemove: string) {
    if (!active) return;
    updateActive({ tags: (active.tags || []).filter((t) => t !== tagToRemove) });
  }

  const wordCount = active?.content.trim() ? active.content.trim().split(/\s+/).length : 0;
  const readMins = wordCount ? Math.max(1, Math.ceil(wordCount / 200)) : 0;
  const saveDotColor =
    saveState === "saving"
      ? "var(--amber)"
      : saveState === "saved"
      ? "var(--teal)"
      : "var(--quiet)";

  const toolbarItems: Array<{ label: string; snippet: string; title: string }> = [
    { label: "H2", snippet: "## Heading", title: "Insert heading" },
    { label: "B", snippet: "**bold text**", title: "Insert bold text" },
    { label: "• List", snippet: "- Bullet point", title: "Insert bullet item" },
    { label: "☐ Task", snippet: "- [ ] Task item", title: "Insert checklist item" },
    { label: "∑ Formula", snippet: "$E = mc^2$", title: "Insert LaTeX formula" },
    { label: "</> Code", snippet: "```\ncode\n```", title: "Insert code block" },
    { label: "❝ Quote", snippet: "> Key takeaway", title: "Insert blockquote" },
  ];

  const pillBase: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    padding: "5px 11px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 580,
    border: "1px solid var(--line)",
    background: "var(--panel-2)",
    color: "var(--muted)",
    cursor: "pointer",
    transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
    whiteSpace: "nowrap",
  };

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> PRIVATE LOCAL EDITOR
          </div>
          <h1 className="editorial-heading">Notes</h1>
          <p>Write calm, structured Markdown study notes with math formulas — autosaved on this device.</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="subtle-button md:hidden"
            onClick={() => setMobileListOpen((open) => !open)}
            aria-expanded={mobileListOpen}
            aria-label="Toggle notes list"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16M4 12h16M4 18h10" />
            </svg>
            {mobileListOpen ? "Hide list" : `Notes (${notes.length})`}
          </button>
          <button type="button" className="primary-btn" onClick={() => void createNote()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New note
          </button>
        </div>
      </div>

      <div
        className="notes-shell"
        style={{
          display: "grid",
          gridTemplateColumns: undefined,
          gap: 16,
          alignItems: "start",
        }}
      >
        <aside
          className={`surface notes-sidebar${mobileListOpen ? " block" : " hidden md:flex"}`}
          style={{
            flexDirection: "column",
            gap: 12,
            padding: 14,
            borderRadius: 18,
            background: "var(--panel)",
            border: "1px solid var(--line)",
            minHeight: 460,
          }}
        >
          <div style={{ position: "relative" }}>
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--quiet)",
                pointerEvents: "none",
              }}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              className="sujo-search"
              placeholder="Search titles, text, tags…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search notes"
              style={{
                width: "100%",
                padding: "8px 12px 8px 32px",
                borderRadius: 999,
                fontSize: 13,
                background: "var(--panel-2)",
                border: "1px solid var(--line)",
                color: "var(--text)",
              }}
            />
          </div>

          <div role="tablist" aria-label="Filter notes" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(
              [
                { id: "all", label: `All (${notes.length})` },
                { id: "pinned", label: `Pinned (${pinnedCount})` },
                { id: "tagged", label: `Tagged (${taggedCount})` },
              ] as const
            ).map((tab) => {
              const selected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(tab.id)}
                  style={{
                    ...pillBase,
                    padding: "4px 10px",
                    fontSize: 11,
                    borderColor: selected
                      ? "color-mix(in srgb, var(--accent) 55%, transparent)"
                      : "var(--line-soft)",
                    background: selected
                      ? "color-mix(in srgb, var(--accent) 14%, transparent)"
                      : "transparent",
                    color: selected ? "var(--accent)" : "var(--muted)",
                    fontWeight: selected ? 680 : 540,
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            className="notes-list"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              overflowY: "auto",
              maxHeight: "62vh",
              paddingRight: 2,
            }}
          >
            {visible.length ? (
              visible.map((note) => {
                const isActive = note.id === activeId;
                const dateLabel = formatShortDate(note.updatedAt || note.createdAt);
                const snippet = note.content
                  ? note.content.replace(/[#>*_`]/g, "").trim().slice(0, 72)
                  : "Empty note";
                return (
                  <button
                    key={note.id}
                    type="button"
                    className={`notes-list-item${isActive ? " active" : ""}`}
                    onClick={() => {
                      setActiveId(note.id);
                      setMobileListOpen(false);
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      gap: 4,
                      width: "100%",
                      textAlign: "left",
                      padding: "11px 12px",
                      borderRadius: 12,
                      border: isActive
                        ? "1px solid color-mix(in srgb, var(--accent) 48%, transparent)"
                        : "1px solid transparent",
                      background: isActive
                        ? "color-mix(in srgb, var(--accent) 11%, var(--panel-2))"
                        : "transparent",
                      transition: "background-color 0.15s ease, border-color 0.15s ease",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, width: "100%" }}>
                      {note.pinned && (
                        <span
                          aria-label="Pinned"
                          style={{
                            display: "inline-flex",
                            color: "var(--accent)",
                            flexShrink: 0,
                          }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M16 3a1 1 0 0 1 .7 1.7L15 6.4V11l2.7 2.7a1 1 0 0 1-.7 1.7H13v5a1 1 0 1 1-2 0v-5H7a1 1 0 0 1-.7-1.7L9 11V6.4L7.3 4.7A1 1 0 0 1 8 3h8Z" />
                          </svg>
                        </span>
                      )}
                      <b
                        style={{
                          fontSize: 13.5,
                          fontWeight: isActive ? 680 : 600,
                          color: "var(--text)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          flex: 1,
                        }}
                      >
                        {note.title || "Untitled note"}
                      </b>
                      {dateLabel && (
                        <span style={{ fontSize: 11, color: "var(--quiet)", flexShrink: 0 }}>
                          {dateLabel}
                        </span>
                      )}
                    </div>
                    <small
                      style={{
                        fontSize: 12,
                        color: "var(--muted)",
                        lineHeight: 1.4,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        width: "100%",
                      }}
                    >
                      {snippet}
                    </small>
                    {(note.tags || []).length > 0 && (
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 2 }}>
                        {(note.tags || []).slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            style={{
                              fontSize: 10.5,
                              padding: "1px 7px",
                              borderRadius: 999,
                              color: "var(--muted)",
                              background: "var(--surface)",
                              border: "1px solid var(--line-soft)",
                            }}
                          >
                            #{tag}
                          </span>
                        ))}
                        {(note.tags || []).length > 2 && (
                          <span style={{ fontSize: 10.5, color: "var(--quiet)", padding: "1px 2px" }}>
                            +{(note.tags || []).length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            ) : (
              <div
                style={{
                  padding: "24px 12px",
                  textAlign: "center",
                  color: "var(--muted)",
                  fontSize: 12.5,
                  lineHeight: 1.5,
                }}
              >
                {notes.length
                  ? "No notes match this filter."
                  : "No notes yet. Tap “+ New note” to start writing."}
              </div>
            )}
          </div>
        </aside>

        <section
          className="surface notes-editor-pane"
          style={{
            display: "flex",
            flexDirection: "column",
            padding: 0,
            overflow: "hidden",
            borderRadius: 20,
            background: "var(--panel)",
            border: "1px solid var(--line)",
            minHeight: 520,
          }}
        >
          {active ? (
            <>
              {/* Top utility & status bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                  padding: "12px 18px",
                  borderBottom: "1px solid var(--line-soft)",
                  background: "color-mix(in srgb, var(--panel-2) 55%, var(--panel))",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span
                    className="mod-save-pill"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 600,
                      border: "1px solid var(--line)",
                      background: "var(--panel)",
                      color: "var(--muted)",
                    }}
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: saveDotColor,
                        flexShrink: 0,
                      }}
                    />
                    {saveState === "saving"
                      ? "Saving…"
                      : saveState === "saved"
                      ? "Saved locally"
                      : "Local"}
                  </span>

                  <span
                    className="notes-word-meta"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 10px",
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 560,
                      color: "var(--quiet)",
                      background: "var(--surface)",
                      border: "1px solid var(--line-soft)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {wordCount} {wordCount === 1 ? "word" : "words"}
                    {readMins ? ` · ${readMins}m read` : ""}
                  </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    style={{
                      ...pillBase,
                      borderColor: active.pinned
                        ? "color-mix(in srgb, var(--accent) 45%, transparent)"
                        : "var(--line)",
                      color: active.pinned ? "var(--accent)" : "var(--muted)",
                      background: active.pinned
                        ? "color-mix(in srgb, var(--accent) 12%, transparent)"
                        : "var(--panel)",
                    }}
                    onClick={() => updateActive({ pinned: !active.pinned })}
                    title={active.pinned ? "Unpin note" : "Pin note"}
                  >
                    {active.pinned ? "Pinned" : "Pin"}
                  </button>

                  <button
                    type="button"
                    style={{
                      ...pillBase,
                      borderColor: preview
                        ? "color-mix(in srgb, var(--teal) 50%, transparent)"
                        : "var(--line)",
                      color: preview ? "var(--teal)" : "var(--text)",
                      background: preview
                        ? "color-mix(in srgb, var(--teal) 12%, transparent)"
                        : "var(--panel)",
                    }}
                    onClick={() => setPreview((p) => !p)}
                  >
                    {preview ? "Edit" : "Preview"}
                  </button>

                  <button
                    type="button"
                    style={{ ...pillBase, background: "var(--panel)" }}
                    onClick={exportMarkdown}
                    title="Download Markdown file"
                  >
                    Export .md
                  </button>

                  <button
                    type="button"
                    onClick={() => void removeActive()}
                    title="Delete note"
                    aria-label="Delete note"
                    style={{
                      ...pillBase,
                      background: "color-mix(in srgb, var(--danger) 10%, transparent)",
                      borderColor: "color-mix(in srgb, var(--danger) 30%, transparent)",
                      color: "var(--danger)",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>

              {/* Formatting toolbar pills */}
              <div
                className="notes-md-bar-wrap"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  overflowX: "auto",
                  padding: "10px 18px",
                  borderBottom: "1px solid var(--line-soft)",
                  background: "var(--panel)",
                  scrollbarWidth: "none",
                }}
              >
                <div
                  className="notes-md-bar"
                  role="toolbar"
                  aria-label="Note formatting"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  {toolbarItems.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      title={item.title}
                      onClick={() => insertSnippet(item.snippet)}
                      style={{
                        ...pillBase,
                        padding: "4px 10px",
                        fontSize: 11.5,
                        fontWeight: 600,
                        background: "var(--panel-2)",
                        borderColor: "var(--line-soft)",
                        color: "var(--text)",
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editorial reading/writing sheet */}
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  width: "100%",
                  maxWidth: 780,
                  margin: "0 auto",
                  padding: "clamp(18px, 3vw, 32px) clamp(18px, 3.5vw, 38px) 28px",
                  gap: 14,
                }}
              >
                <input
                  className="notes-title-input"
                  value={active.title}
                  onChange={(e) => updateActive({ title: e.target.value })}
                  placeholder="Untitled note"
                  aria-label="Note title"
                  style={{
                    width: "100%",
                    border: "0",
                    outline: "none",
                    background: "transparent",
                    color: "var(--text)",
                    fontSize: "clamp(24px, 3vw, 32px)",
                    fontWeight: 740,
                    letterSpacing: "-0.03em",
                    lineHeight: 1.2,
                    padding: "2px 0",
                    boxShadow: "none",
                  }}
                />

                {/* Tags pills + inline editor */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    flexWrap: "wrap",
                    paddingBottom: 12,
                    borderBottom: "1px solid var(--line-soft)",
                  }}
                >
                  {(active.tags || []).map((tag) => (
                    <span
                      key={tag}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "3px 9px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 580,
                        color: "var(--accent)",
                        background: "color-mix(in srgb, var(--accent) 11%, transparent)",
                        border: "1px solid color-mix(in srgb, var(--accent) 26%, transparent)",
                      }}
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        aria-label={`Remove tag ${tag}`}
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "inherit",
                          padding: 0,
                          lineHeight: 1,
                          fontSize: 13,
                          cursor: "pointer",
                          opacity: 0.75,
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    className="notes-tags-input"
                    value={(active.tags || []).join(", ")}
                    onChange={(e) =>
                      updateActive({
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Add tags (comma separated, e.g. Physics, Ch. 4)"
                    aria-label="Note tags"
                    style={{
                      flex: "1 1 180px",
                      minWidth: 160,
                      border: "0",
                      outline: "none",
                      background: "transparent",
                      color: "var(--muted)",
                      fontSize: 12.5,
                      padding: "3px 0",
                      boxShadow: "none",
                    }}
                  />
                </div>

                {preview ? (
                  <div
                    className="notes-preview-body"
                    style={{
                      flex: 1,
                      minHeight: 320,
                      color: "var(--text)",
                      fontSize: 15.5,
                      lineHeight: 1.78,
                    }}
                  >
                    {active.content ? (
                      <AIAnswer content={active.content} />
                    ) : (
                      <div
                        style={{
                          padding: "36px 20px",
                          textAlign: "center",
                          borderRadius: 14,
                          border: "1px dashed var(--line)",
                          color: "var(--muted)",
                          fontSize: 13.5,
                        }}
                      >
                        Nothing to preview yet. Switch back to Edit to start writing.
                      </div>
                    )}
                  </div>
                ) : (
                  <textarea
                    className="notes-textarea"
                    value={active.content}
                    onChange={(e) => updateActive({ content: e.target.value })}
                    placeholder="Start writing… Use Markdown for structure or type $E = mc^2$ and tap Preview to render formulas."
                    style={{
                      flex: 1,
                      width: "100%",
                      minHeight: 360,
                      border: "0",
                      outline: "none",
                      resize: "vertical",
                      background: "transparent",
                      color: "var(--text)",
                      fontSize: 15.5,
                      lineHeight: 1.78,
                      padding: "4px 0",
                      boxShadow: "none",
                    }}
                  />
                )}
              </div>
            </>
          ) : (
            <div
              className="empty-state"
              style={{
                flex: 1,
                minHeight: 420,
                padding: 36,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                textAlign: "center",
              }}
            >
              <span
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--accent)",
                  background: "color-mix(in srgb, var(--accent) 12%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--accent) 26%, transparent)",
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
              <b style={{ fontSize: 16, color: "var(--text)" }}>Your calm writing space</b>
              <span style={{ maxWidth: 320, fontSize: 13.5, color: "var(--muted)", lineHeight: 1.55 }}>
                Capture lecture notes, summaries, and formulas privately on this device.
              </span>
              <button
                type="button"
                className="primary-btn"
                style={{ marginTop: 6 }}
                onClick={() => void createNote()}
              >
                + Create your first note
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
