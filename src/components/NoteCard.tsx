/**
 * A note's card: what it is about, its words, its images, links and recording, and a pencil that opens it in the notes popup.
 * My Notes' own card, in a file of its own so that a reader can place a note on their Dashboard.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowSquareOut, CalendarBlank, Link, Microphone, Pause, PencilSimple, Play, Tag, Trash, X } from "@phosphor-icons/react";
import { isFigureLink } from "../lib/figureNotes";
import { useNoteImages } from "../lib/noteImages";
import { ARTICLE_KIND, COMPARISON_JOIN, sectionOf, sitePath } from "../lib/noteKinds";
import type { Note } from "../lib/notesStore";
import { voiceNoteUrl } from "../lib/supabaseData";

export function NoteCard({ note, formatDate, onDelete, isMutating = false }: {
  note: Note;
  formatDate: (d: string) => string;
  /** Deletes the note for good. Left out - on the Dashboard, where a card taken off is not its note deleted - there is no button for it. */
  onDelete?: (note: Note) => void;
  isMutating?: boolean;
}) {
  const navigate = useNavigate();
  /* A comparison's note, as asked, shows the comparison: its places, and a press that opens it again on the Compare page.
     A link to another page of the site opens it here; a link elsewhere is listed as before. */
  const isComparison = note.entityType === "Comparison";
  const places = isComparison && note.entityName ? note.entityName.split(COMPARISON_JOIN) : [];
  const onSite = note.links.flatMap((url) => {
    const path = sitePath(url);
    return path ? [{ url, path }] : [];
  });
  const comparisonAt = isComparison ? onSite.find((l) => l.path.startsWith("/dashboard/rankings")) : undefined;
  const sitePages = onSite.filter((l) => l !== comparisonAt);
  /* A saved article's note, as asked, leads to the article: by its headline, and by a button that names the outlet's site. */
  const outside = note.links.filter((url) => !sitePath(url));
  const article = note.entityType === ARTICLE_KIND ? outside[0] : undefined;
  const noteLinks = outside.filter((url) => url !== article);
  const images = useNoteImages(note.id);
  const [large, setLarge] = useState<{ id: string; name: string; url: string } | null>(null);
  useEffect(() => {
    if (!large) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setLarge(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [large]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  /* A note grows with what is written in it, line breaks kept. A very long
     one stops at twelve lines with "Show more" rather than stretching the
     page; whether it needs that is measured, not guessed from its length. */
  const bodyRef = useRef<HTMLParagraphElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [note.content, expanded]);

  // Recordings are private, so the playable URL is signed on demand and
  // lasts an hour, rather than being fetched for every card on the page.
  const togglePlay = async () => {
    if (isPlaying) { audioRef.current?.pause(); setIsPlaying(false); return; }
    let src = audioSrc;
    if (!src && note.voicePath) {
      src = await voiceNoteUrl(note.voicePath);
      if (!src) { setAudioError(true); return; }
      setAudioSrc(src);
    }
    const el = audioRef.current;
    if (!el || !src) return;
    if (el.src !== src) el.src = src;
    try { await el.play(); setIsPlaying(true); } catch { setAudioError(true); }
  };

  return (
    <article className="bg-card border border-border rounded-lg p-5 flex flex-col gap-3 group">
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {note.entityName && !isComparison && (
            <div className="flex items-center gap-1 mb-1.5">
              <Tag size={12} weight="fill" className="text-secondary shrink-0" />
              <span className="text-xs font-mono text-secondary truncate">
                {note.entityName}{note.entityType ? ` · ${note.entityType}` : ""}
              </span>
            </div>
          )}
          {isComparison && (
            <div className="flex flex-col gap-1.5 mb-1.5">
              <div className="flex items-center gap-1">
                <Tag size={12} weight="fill" className="text-secondary shrink-0" />
                <span className="text-xs font-mono text-secondary">Comparison · {places.length} places</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {places.map((p, i) => (
                  <span key={`${p}-${i}`} className="px-2 py-0.5 rounded-full border border-border text-[10px] font-sans font-semibold text-foreground">
                    {p}
                  </span>
                ))}
              </div>
            </div>
          )}
          <h3
            className={`text-sm font-semibold font-sans text-foreground leading-snug break-words ${expanded ? "" : "line-clamp-2"}`}
          >
            {article ? (
              <a href={article} target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-2">
                {note.title || "Untitled article"}
              </a>
            ) : (
              note.title || "Untitled Note"
            )}
          </h3>
        </div>
        {/* Edit, as asked: the note opened in the Quick Note popup, its fields filled in, to change or add to - images too. */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("open-notes-popup", { detail: { edit: note } }))}
            disabled={isMutating}
            className="p-1 text-muted-foreground hover:text-foreground transition-colors duration-150 disabled:opacity-40"
            aria-label={`Edit note: ${note.title || "Untitled"}`}
            title="Edit, or add to it"
          >
            <PencilSimple size={15} weight="bold" />
          </button>
          {onDelete && (
            <button
              onClick={() => onDelete(note)}
              disabled={isMutating}
              className="p-1 text-muted-foreground hover:text-destructive transition-colors duration-150 disabled:opacity-40"
              aria-label={`Delete note: ${note.title || "Untitled"}`}
            >
              <Trash size={15} weight="bold" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div>
        <p
          ref={bodyRef}
          className={`text-xs text-muted-foreground font-sans leading-relaxed whitespace-pre-wrap break-words ${expanded ? "" : "line-clamp-[12]"}`}
        >
          {note.content}
        </p>
        {(overflows || expanded) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1.5 text-xs font-semibold font-sans text-secondary hover:underline"
            aria-expanded={expanded}
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>

      {/* Its images, as asked: small, three across, each opening large over the page; kept in this browser. */}
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-1.5">
          {images.map((img) => (
            <li key={img.id}>
              <button type="button" onClick={() => setLarge(img)} className="block w-full cursor-zoom-in" aria-label={`Open ${img.name} larger`}>
                <img src={img.url} alt={img.name} className="w-full h-20 object-cover rounded-md border border-border" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {large && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm animate-fade-in"
          onClick={() => setLarge(null)}
          role="dialog"
          aria-modal="true"
          aria-label={large.name}
        >
          <img src={large.url} alt={large.name} className="max-w-full max-h-full rounded-lg shadow-2xl" />
          <button
            type="button"
            onClick={() => setLarge(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-background/80 text-foreground hover:bg-background transition-colors"
            aria-label="Close the image"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      )}

      {/* The comparison itself, opened again on the Compare page; and any other page of the site the note links to. */}
      {(comparisonAt || sitePages.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {comparisonAt && (
            <button
              type="button"
              onClick={() => navigate(comparisonAt.path)}
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full border border-border text-[11px] font-semibold font-sans text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              Open the comparison <ArrowRight size={10} weight="bold" aria-hidden />
            </button>
          )}
          {sitePages.map((l) => (
            <button
              key={l.url}
              type="button"
              onClick={() => navigate(l.path)}
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full border border-border text-[11px] font-sans text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              {isFigureLink(l.url) ? "Where the figure is" : (sectionOf(new URL(l.url).pathname)?.label ?? "This site")} <ArrowRight size={10} weight="bold" aria-hidden />
            </button>
          ))}
        </div>
      )}

      {article && (
        <a
          href={article}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start inline-flex items-center gap-1 px-2.5 h-7 rounded-full border border-border text-[11px] font-semibold font-sans text-foreground hover:bg-muted/60 transition-colors"
        >
          Read it at {new URL(article).hostname.replace(/^www\./, "")} <ArrowSquareOut size={11} weight="bold" aria-hidden />
        </a>
      )}

      {/* Links */}
      {noteLinks.length > 0 && (
        <div className="flex flex-col gap-1 pt-2 border-t border-border">
          <p className="text-[10px] font-semibold font-sans text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-0.5">
            <Link size={10} weight="bold" /> Links ({noteLinks.length})
          </p>
          {noteLinks.map((url, i) => (
            <a key={i} href={url} target="_blank" rel="noopener noreferrer"
              className="text-xs font-mono text-secondary truncate hover:underline block"
              onClick={(e) => e.stopPropagation()}>
              {url.replace(/^https?:\/\//, "").slice(0, 40)}{url.length > 40 ? "…" : ""}
            </a>
          ))}
        </div>
      )}

      {/* Voice recording */}
      {note.voicePath && (
        <div className="flex items-center gap-2 bg-muted rounded-md px-3 py-2 border-t border-border mt-auto">
          <audio ref={audioRef} onEnded={() => setIsPlaying(false)} />
          <Microphone size={12} weight="fill" className="text-secondary shrink-0" />
          <span className="text-xs font-mono text-muted-foreground flex-1">
            {audioError ? "Recording unavailable" : "Voice note"}
          </span>
          <button
            onClick={togglePlay}
            className="text-secondary hover:text-secondary/80 transition-colors"
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}
          </button>
        </div>
      )}

      {/* Footer date */}
      <div className="flex items-center gap-1 text-xs font-mono text-muted-foreground pt-2 border-t border-border mt-auto">
        <CalendarBlank size={12} weight="fill" className="text-secondary" />
        {formatDate(note.createdAt)}
      </div>
    </article>
  );
}
