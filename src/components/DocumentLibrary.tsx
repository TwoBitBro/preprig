"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import {
  deleteDocument,
  getDocumentBlob,
  importDocument,
  listDocuments,
  markDocumentOpened,
  updateDocument,
  type DocumentRecord,
} from "@/lib/storage/fileService";
import { createRecord, listRecords, type StoredRecord } from "@/lib/storage/storageService";

export type LibraryItem = {
  id: string;
  title: string;
  kind: string;
  content: string;
  createdAt?: string;
  [key: string]: unknown;
};

type Folder = StoredRecord & { name: string };

type Props = {
  items: LibraryItem[];
  onReadSavedNote: (item: LibraryItem) => void;
  onDeleteSavedNote: (id: string) => void;
  onUseForAI: (file: File) => void;
  savedNoteContent: string;
  onCloseSavedNote: () => void;
};

function getFileBadge(mimeType: string, name: string): { label: string; color: string } {
  const lower = `${mimeType} ${name}`.toLowerCase();
  if (lower.includes("pdf")) return { label: "PDF", color: "var(--danger)" };
  if (lower.includes("image") || /\.(png|jpe?g|webp|gif)$/.test(lower)) return { label: "IMG", color: "var(--teal)" };
  if (lower.includes("word") || /\.(docx?)$/.test(lower)) return { label: "DOC", color: "var(--blue)" };
  return { label: "TXT", color: "var(--accent)" };
}

export default function DocumentLibrary({
  items,
  onReadSavedNote,
  onDeleteSavedNote,
  onUseForAI,
  savedNoteContent,
  onCloseSavedNote,
}: Props) {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [query, setQuery] = useState("");
  const [folderId, setFolderId] = useState("");
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<{ title: string; url: string; text?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void Promise.all([listDocuments(), listRecords<Folder>("noteFolders")])
      .then(([docs, savedFolders]) => {
        setDocuments(docs);
        setFolders(savedFolders);
      })
      .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Could not load documents."));
  }, []);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const favouriteCount = useMemo(() => documents.filter((d) => d.favourite).length, [documents]);

  const visibleDocuments = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return documents
      .filter((document) => !showFavOnly || document.favourite)
      .filter((document) => !folderId || document.folderId === folderId)
      .filter(
        (document) =>
          !normalized ||
          [document.title, document.name, ...document.tags].some((value) =>
            value.toLowerCase().includes(normalized),
          ),
      )
      .sort((a, b) =>
        (b.lastOpenedAt || b.updatedAt || b.createdAt || "").localeCompare(
          a.lastOpenedAt || a.updatedAt || a.createdAt || "",
        ),
      );
  }, [documents, folderId, query, showFavOnly]);

  async function importFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setBusy(true);
    setMessage("");
    try {
      const imported = await Promise.all(
        files.map((file) =>
          importDocument(file, {
            folderId: folderId || null,
          }),
        ),
      );
      setDocuments((current) => [...imported, ...current]);
      setMessage(`${imported.length} document${imported.length === 1 ? "" : "s"} saved on this device.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not import the selected files.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function addFolder(event: FormEvent) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;
    const folder = await createRecord<Folder>("noteFolders", {
      id: crypto.randomUUID(),
      name,
    });
    setFolders((current) => [...current, folder]);
    setFolderName("");
    setFolderId(folder.id);
  }

  async function changeDocument(id: string, changes: Partial<DocumentRecord>) {
    const updated = await updateDocument(id, changes);
    setDocuments((current) => current.map((document) => (document.id === id ? updated : document)));
  }

  async function removeDocument(id: string) {
    if (!window.confirm("Delete this imported document from Student OS? This cannot be undone.")) return;
    await deleteDocument(id);
    setDocuments((current) => current.filter((document) => document.id !== id));
    if (expandedId === id) setExpandedId(null);
  }

  async function openDocument(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) {
      setMessage("The original file is missing from local storage.");
      return;
    }
    await markDocumentOpened(document.id);
    setDocuments((current) =>
      current.map((item) =>
        item.id === document.id ? { ...item, lastOpenedAt: new Date().toISOString() } : item,
      ),
    );
    const url = URL.createObjectURL(blob);
    let text: string | undefined;
    if (blob.type === "text/plain") text = await blob.text();
    setPreview((current) => {
      if (current?.url) URL.revokeObjectURL(current.url);
      return { title: document.title, url, text };
    });
  }

  async function downloadDocument(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    link.download = document.name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function sendDocumentToAI(document: DocumentRecord) {
    const blob = await getDocumentBlob(document.id);
    if (!blob) {
      setMessage("The original file is missing from local storage.");
      return;
    }
    onUseForAI(new File([blob], document.name, { type: document.mimeType }));
  }

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> YOUR PRIVATE SPACE
          </div>
          <h1>Document library</h1>
          <p>Keep imported files, folders, and useful AI notes safely on this device.</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button
            className="primary-btn"
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            style={{ minHeight: 38, padding: "0 16px" }}
          >
            {busy ? "Importing…" : "+ Import files"}
          </button>
          <input
            ref={fileRef}
            type="file"
            hidden
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.txt,application/pdf,image/*,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            onChange={importFiles}
          />
        </div>
      </div>

      {/* Compact KPI summary strip */}
      <div
        className="stats-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 12,
          marginBottom: 4,
        }}
      >
        {[
          { label: "DOCUMENTS", value: documents.length, hint: "Stored locally" },
          { label: "FOLDERS", value: folders.length, hint: "Subject groups" },
          { label: "FAVOURITES", value: favouriteCount, hint: "Starred files" },
          { label: "AI NOTES", value: items.length, hint: "Saved summaries" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="surface"
            style={{ padding: "12px 14px", borderRadius: 14, display: "grid", gap: 3 }}
          >
            <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>
              {kpi.label}
            </small>
            <strong style={{ fontSize: 22, fontWeight: 760, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
              {kpi.value}
            </strong>
            <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{kpi.hint}</span>
          </div>
        ))}
      </div>

      <section className="surface document-library-panel" style={{ padding: 18, display: "grid", gap: 14 }}>
        {/* Search & Filter Pill Strip */}
        <div
          className="document-toolbar"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
          }}
        >
          <div
            style={{
              flex: "1 1 220px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              minHeight: 38,
              padding: "0 12px",
              borderRadius: 999,
              border: "1px solid var(--line)",
              background: "var(--panel-2)",
            }}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="var(--quiet)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search files, titles, or tags…"
              aria-label="Search documents"
              style={{
                flex: 1,
                minWidth: 0,
                border: "none",
                background: "transparent",
                color: "var(--text)",
                fontSize: 13,
                boxShadow: "none",
                padding: 0,
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                style={{ border: "none", background: "transparent", color: "var(--quiet)", padding: "0 4px", fontSize: 16, lineHeight: 1 }}
              >
                ×
              </button>
            )}
          </div>

          <select
            value={folderId}
            onChange={(event) => setFolderId(event.target.value)}
            aria-label="Filter folder"
            style={{
              minHeight: 38,
              padding: "0 12px",
              borderRadius: 999,
              background: "var(--panel-2)",
              color: "var(--text)",
              fontSize: 12.5,
            }}
          >
            <option value="">All folders</option>
            {folders.map((folder) => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="subtle-button"
            aria-pressed={showFavOnly}
            onClick={() => setShowFavOnly((v) => !v)}
            style={{
              minHeight: 38,
              padding: "0 13px",
              fontSize: 12.5,
              borderColor: showFavOnly ? "color-mix(in srgb, var(--amber) 55%, transparent)" : undefined,
              background: showFavOnly ? "color-mix(in srgb, var(--amber) 14%, var(--panel-2))" : undefined,
              color: showFavOnly ? "var(--text)" : undefined,
            }}
          >
            {showFavOnly ? "★ Starred" : "☆ Starred"}
          </button>
        </div>

        {/* Folder pills & quick creator */}
        <form
          className="folder-form"
          onSubmit={addFolder}
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            paddingTop: 10,
            borderTop: "1px solid var(--line-soft)",
          }}
        >
          <input
            value={folderName}
            onChange={(event) => setFolderName(event.target.value)}
            placeholder="New subject folder…"
            aria-label="New subject folder"
            style={{
              flex: "0 1 210px",
              minHeight: 34,
              padding: "0 12px",
              borderRadius: 999,
              background: "var(--panel-2)",
              color: "var(--text)",
              fontSize: 12.5,
            }}
          />
          <button className="subtle-button" type="submit" style={{ minHeight: 34, padding: "0 13px", fontSize: 12 }}>
            + Add folder
          </button>
          {folders.map((f) => {
            const active = folderId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFolderId(active ? "" : f.id)}
                style={{
                  minHeight: 30,
                  padding: "0 11px",
                  borderRadius: 999,
                  fontSize: 11.5,
                  fontWeight: active ? 700 : 500,
                  border: active
                    ? "1px solid color-mix(in srgb, var(--accent) 55%, transparent)"
                    : "1px solid var(--line)",
                  background: active ? "color-mix(in srgb, var(--accent) 14%, var(--panel-2))" : "transparent",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {f.name}
              </button>
            );
          })}
        </form>

        {message && <div className="inline-error">{message}</div>}

        {visibleDocuments.length ? (
          <div
            className="document-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 12,
            }}
          >
            {visibleDocuments.map((document) => {
              const badge = getFileBadge(document.mimeType, document.name);
              const isExpanded = expandedId === document.id;
              const folderLabel = folders.find((f) => f.id === document.folderId)?.name;
              return (
                <article
                  className="document-card library-card"
                  key={document.id}
                  style={{
                    padding: 15,
                    borderRadius: 14,
                    background: "var(--panel-2)",
                    border: "1px solid var(--line-soft)",
                    display: "grid",
                    gap: 10,
                    alignContent: "start",
                  }}
                >
                  <div className="document-card-head" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                      <span
                        style={{
                          minWidth: 36,
                          height: 36,
                          borderRadius: 9,
                          display: "grid",
                          placeItems: "center",
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: "0.05em",
                          color: badge.color,
                          background: `color-mix(in srgb, ${badge.color} 14%, var(--panel))`,
                          border: `1px solid color-mix(in srgb, ${badge.color} 30%, transparent)`,
                          flex: "none",
                        }}
                      >
                        {badge.label}
                      </span>
                      <div style={{ minWidth: 0, display: "grid", gap: 2 }}>
                        <b style={{ fontSize: 14, fontWeight: 650, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {document.title}
                        </b>
                        <small style={{ fontSize: 11.5, color: "var(--quiet)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {(document.size / 1024 / 1024).toFixed(2)} MB · {document.createdAt ? new Date(document.createdAt).toLocaleDateString() : "Recent"}
                        </small>
                      </div>
                    </div>
                    <button
                      className="icon-btn"
                      type="button"
                      onClick={() => changeDocument(document.id, { favourite: !document.favourite })}
                      aria-label="Toggle favourite"
                      style={{ color: document.favourite ? "var(--amber)" : "var(--quiet)", fontSize: 16 }}
                    >
                      {document.favourite ? "★" : "☆"}
                    </button>
                  </div>

                  {(folderLabel || document.tags.length > 0) && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                      {folderLabel && (
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: "var(--accent)",
                            background: "color-mix(in srgb, var(--accent) 12%, var(--panel))",
                          }}
                        >
                          {folderLabel}
                        </span>
                      )}
                      {document.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          style={{
                            padding: "3px 8px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            color: "var(--muted)",
                            background: "var(--panel)",
                            border: "1px solid var(--line-soft)",
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {document.summary && !isExpanded && (
                    <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--muted)" }}>
                      {document.summary.slice(0, 110)}
                      {document.summary.length > 110 ? "…" : ""}
                    </p>
                  )}

                  <div className="document-actions" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    <button className="primary-btn" type="button" onClick={() => openDocument(document)} style={{ minHeight: 32, padding: "0 12px", fontSize: 12 }}>
                      Preview
                    </button>
                    <button className="subtle-button" type="button" onClick={() => sendDocumentToAI(document)} style={{ minHeight: 32, padding: "0 11px", fontSize: 12 }}>
                      Ask AI
                    </button>
                    <button className="subtle-button" type="button" onClick={() => downloadDocument(document)} style={{ minHeight: 32, padding: "0 11px", fontSize: 12 }}>
                      Download
                    </button>
                    <button
                      className="subtle-button"
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : document.id)}
                      style={{ minHeight: 32, padding: "0 11px", fontSize: 12 }}
                    >
                      {isExpanded ? "Done" : "Edit"}
                    </button>
                  </div>

                  {isExpanded && (
                    <div
                      style={{
                        display: "grid",
                        gap: 8,
                        paddingTop: 10,
                        borderTop: "1px solid var(--line-soft)",
                      }}
                    >
                      <label style={{ display: "grid", gap: 4, fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>
                        File name
                        <input
                          defaultValue={document.title}
                          onBlur={(event) => changeDocument(document.id, { title: event.target.value.trim() || document.title })}
                          style={{ minHeight: 32, padding: "0 9px", background: "var(--panel)", color: "var(--text)", fontSize: 12.5 }}
                        />
                      </label>
                      <label style={{ display: "grid", gap: 4, fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>
                        Folder
                        <select
                          value={document.folderId || ""}
                          onChange={(event) => changeDocument(document.id, { folderId: event.target.value || null })}
                          style={{ minHeight: 32, padding: "0 9px", background: "var(--panel)", color: "var(--text)", fontSize: 12.5 }}
                        >
                          <option value="">Unfiled</option>
                          {folders.map((folder) => (
                            <option value={folder.id} key={folder.id}>
                              {folder.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label style={{ display: "grid", gap: 4, fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>
                        Tags (comma-separated)
                        <input
                          defaultValue={document.tags.join(", ")}
                          onBlur={(event) =>
                            changeDocument(document.id, {
                              tags: event.target.value
                                .split(",")
                                .map((tag) => tag.trim())
                                .filter(Boolean),
                            })
                          }
                          style={{ minHeight: 32, padding: "0 9px", background: "var(--panel)", color: "var(--text)", fontSize: 12.5 }}
                        />
                      </label>
                      <label style={{ display: "grid", gap: 4, fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>
                        Summary
                        <textarea
                          rows={2}
                          defaultValue={document.summary || ""}
                          onBlur={(event) => changeDocument(document.id, { summary: event.target.value })}
                          style={{ padding: "7px 9px", background: "var(--panel)", color: "var(--text)", fontSize: 12.5, resize: "vertical" }}
                        />
                      </label>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => removeDocument(document.id)}
                        style={{ justifySelf: "start", color: "var(--danger)", fontSize: 12 }}
                      >
                        Delete file
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state" style={{ padding: "36px 16px", gap: 8 }}>
            <span className="empty-icon" aria-hidden="true" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </span>
            <b>{query || folderId || showFavOnly ? "No matching documents" : "Your library is empty"}</b>
            <span>
              {query || folderId || showFavOnly
                ? "Try clearing your search or folder filter."
                : "Import a PDF, image, DOC/DOCX or text file. It stays privately on this device."}
            </span>
            {query || folderId || showFavOnly ? (
              <button
                type="button"
                className="subtle-button"
                onClick={() => {
                  setQuery("");
                  setFolderId("");
                  setShowFavOnly(false);
                }}
                style={{ marginTop: 4 }}
              >
                Clear filters
              </button>
            ) : (
              <button type="button" className="primary-btn" onClick={() => fileRef.current?.click()} style={{ marginTop: 6 }}>
                + Import your first file
              </button>
            )}
          </div>
        )}
      </section>

      {preview && (
        <section className="surface document-preview" style={{ padding: 18, display: "grid", gap: 12 }}>
          <div className="section-head">
            <h3>{preview.title}</h3>
            <button className="icon-btn" type="button" onClick={() => setPreview(null)} aria-label="Close preview">
              ×
            </button>
          </div>
          {preview.text ? (
            <pre style={{ margin: 0, maxHeight: 420, overflow: "auto", padding: 14, borderRadius: 12, background: "var(--panel-2)", border: "1px solid var(--line-soft)", fontSize: 13, whiteSpace: "pre-wrap" }}>
              {preview.text}
            </pre>
          ) : (
            <iframe
              src={preview.url}
              title={`Preview of ${preview.title}`}
              style={{ width: "100%", height: 480, borderRadius: 12, border: "1px solid var(--line-soft)", background: "var(--panel-2)" }}
            />
          )}
        </section>
      )}

      {items.length > 0 && (
        <section className="surface saved-notes-panel" style={{ padding: 18, display: "grid", gap: 10 }}>
          <div className="section-head">
            <div>
              <div className="section-kicker">SAVED AI NOTES</div>
              <h3>Your study notes</h3>
            </div>
            <span className="count-pill">{items.length}</span>
          </div>
          <div className="library-list" style={{ marginTop: 0 }}>
            {items.map((item) => (
              <article className="library-item" key={item.id}>
                <div className="library-copy">
                  <b style={{ fontSize: 13.5 }}>{item.title}</b>
                  <small>
                    {item.kind} · {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Saved just now"}
                  </small>
                  <p style={{ fontSize: 12.5 }}>
                    {item.content.slice(0, 170)}
                    {item.content.length > 170 ? "…" : ""}
                  </p>
                </div>
                <div className="library-actions">
                  <button className="subtle-button" type="button" onClick={() => onReadSavedNote(item)}>
                    Read notes
                  </button>
                  <button className="icon-btn" type="button" onClick={() => onDeleteSavedNote(item.id)} aria-label="Delete saved note">
                    ×
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {savedNoteContent && (
        <section className="surface answer-panel library-reader">
          <div className="section-head">
            <h3>Saved study notes</h3>
            <button className="icon-btn" type="button" onClick={onCloseSavedNote} aria-label="Close note reader">
              ×
            </button>
          </div>
          <div className="answer-content">
            <AIAnswer content={savedNoteContent} />
          </div>
        </section>
      )}
    </div>
  );
}
