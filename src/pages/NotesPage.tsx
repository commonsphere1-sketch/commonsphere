import { useState, useRef, useLayoutEffect, useEffect } from "react";
import { useNoteImages } from "@/lib/noteImages";
import { SiteMark } from "../components/SiteMark";
import { useAuth } from "@/contexts/AuthContext";
import { useNotesStore, type Note } from "@/lib/notesStore";
import { voiceNoteUrl } from "@/lib/supabaseData";
import {
  NotePencil,
  Trash,
  Spinner,
  Tag,
  CalendarBlank,
  Link,
  Microphone,
  Play,
  Pause,
} from "@phosphor-icons/react";
import { FollowedPlaces } from "@/components/FollowedPlaces";
import type { EntityType } from "@/lib/watchlist";
import { useNavigate } from "react-router-dom";
import { ArrowRight, PencilSimple, Plus, Star, X } from "@phosphor-icons/react";
import { FilterBar } from "@/components/FilterBar";
import { useNotes } from "@/contexts/NotesContext";
import { useFollowedCities } from "@/lib/followedCities";
import { COMPARISON_JOIN, NOTE_KINDS, SITE_SECTIONS, followedFallback, followedKind, followedLink, sectionOf, sitePath } from "@/lib/noteKinds";
import { isFigureLink } from "@/lib/figureNotes";

export function NotesPage() {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>("All");
  const { isConfigured, openAuth } = useAuth();
  const { notes, isPending, error, mode, deviceCount, remove, importDeviceNotes } = useNotesStore();
  const [isMutating, setIsMutating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState("");

  // Every kind of thing the site holds that a note can be about: the note popup tags a note with one.
  const entityTypes = ["All", ...NOTE_KINDS];
  const navigate = useNavigate();
  const { openNote } = useNotes();
  /* The cities and municipalities followed with a star: kept in this browser, each by the name and the path kept with it. */
  const local = useFollowedCities();
  const followedLocal = local.ids
    .map((id) => ({ id, kind: followedKind(id), name: local.about(id)?.name, to: local.about(id)?.to ?? followedLink(id) }))
    .filter((f) => (filterType === "All" || filterType === f.kind) && (!search || (f.name ?? "").toLowerCase().includes(search.toLowerCase())));
  /** How many notes are about each page of the site. */
  const aboutPage = (s: { label: string; was?: string[] }) => notes.filter((n: Note) => n.entityType === "Page" && (n.entityName === s.label || (n.entityName != null && !!s.was?.includes(n.entityName)))).length;
  const followTypes: EntityType[] =
    filterType === "All" ? ["country", "state"] : filterType === "Country" ? ["country"] : filterType === "State" ? ["state"] : [];

  const filtered = notes.filter((n: Note) => {
    const matchSearch =
      !search ||
      n.title?.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase()) ||
      n.entityName?.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "All" || n.entityType === filterType;
    return matchSearch && matchType;
  });

  const handleDelete = async (note: Note) => {
    setIsMutating(true);
    setActionError("");
    const r = await remove(note);
    if (!r.ok) setActionError(r.message ?? "The note could not be deleted.");
    setIsMutating(false);
  };

  const handleImport = async () => {
    setImporting(true);
    const { moved, failed } = await importDeviceNotes();
    setImporting(false);
    setImportResult(
      failed
        ? `Moved ${moved}; ${failed} could not be moved and are still in this browser.`
        : `Moved ${moved} note${moved === 1 ? "" : "s"} into your account.`,
    );
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-screen-2xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3">
              <SiteMark />
              My Notes</h1>
          </div>
        </div>

        {/* The banner of headlines about the places you follow stood here; it was taken off, as asked. */}

        {/* Where these notes live, and how to move them. */}
        {mode === "device" ? (
          <div className="mb-6 rounded-xl border border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-sans text-muted-foreground leading-relaxed max-w-2xl">
              {isConfigured
                ? "These notes are saved in this browser only. Sign in to keep them in your account, on every device, and to add voice recordings."
                : "These notes are saved in this browser only, and clearing its data removes them."}
            </p>
            {isConfigured && (
              <button
                onClick={() => openAuth("signin")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80"
              >
                Sign in
              </button>
            )}
          </div>
        ) : deviceCount > 0 || importResult ? (
          <div className="mb-6 rounded-xl border border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-sans text-muted-foreground">
              {importResult ||
                `${deviceCount} note${deviceCount === 1 ? " was" : "s were"} written in this browser before you signed in.`}
            </p>
            {deviceCount > 0 && (
              <button
                onClick={handleImport}
                disabled={importing}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
              >
                {importing ? "Moving…" : "Move them into my account"}
              </button>
            )}
          </div>
        ) : null}

        {actionError && (
          <p className="mb-4 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            {actionError}
          </p>
        )}

        {/* The search and the kinds, in the site's sticky bar. */}
        <FilterBar label="Notes by kind" className="mb-6" search={{ value: search, onChange: setSearch, placeholder: "Search notes…" }}>
          {entityTypes.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              aria-pressed={filterType === t}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                filterType === t ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              {t}
              {t !== "All" && notes.some((n: Note) => n.entityType === t) ? ` · ${notes.filter((n: Note) => n.entityType === t).length}` : ""}
            </button>
          ))}
        </FilterBar>

        {/* Your notes, right under the bar of kinds, as asked - above the places followed and the pages of the site. */}
        <div className="mb-6">
          {isPending && (
            <div className="flex items-center justify-center py-10 text-muted-foreground gap-2">
              <Spinner size={22} className="animate-spin" />
              <span className="text-sm font-sans">Loading notes…</span>
            </div>
          )}

          {error && (
            <div className="text-center py-10 text-destructive text-sm font-sans">
              Your notes could not be loaded: {error}
            </div>
          )}

          {!isPending && !error && (
            <>
              {filtered.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground font-sans">
                  <NotePencil size={48} weight="thin" className="mx-auto mb-3 text-muted-foreground" />
                  <p className="text-sm">
                    {filterType === "Comparison" && !notes.some((n: Note) => n.entityType === "Comparison")
                      ? "No comparison noted yet. Pin two places or more on the Compare page, or on the Dashboard's Compare card, and press Note: the comparison is kept here with its places and a link that opens it again."
                      : notes.length === 0
                        ? "No notes yet. Use the popup button in the corner of any page, or a + below, to write your first."
                        : "No note matches."}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
                  {filtered.map((note: Note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      formatDate={formatDate}
                      onDelete={handleDelete}
                      isMutating={isMutating}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* The countries and states you follow, kept here beside your notes.
            The type buttons and the search narrow these too; a city or an
            economy cannot be followed, so those filters hide this. The cities
            and municipalities followed with a star are listed under it. */}
        {followTypes.length > 0 && (
          <FollowedPlaces
            types={followTypes}
            title={
              followTypes.length === 2
                ? "Places you follow"
                : followTypes[0] === "country"
                  ? "Countries you follow"
                  : "States you follow"
            }
            match={search ? (name) => name.toLowerCase().includes(search.toLowerCase()) : undefined}
            emptyText={
              <>
                Follow a country or a US state with the ☆ on its card or in its pop-up and its card is kept
                here, with its key figures and anything that changes in a data update since you last looked.
              </>
            }
          />
        )}

        {/* The cities and municipalities followed with a star: kept in this browser. */}
        {followedLocal.length > 0 && (
          <section className="mb-6" aria-label="Cities, municipalities, leaders and economies you follow">
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-[10px] font-bold font-sans text-muted-foreground uppercase tracking-widest">Cities, municipalities, leaders and economies you follow · {followedLocal.length}</h2>
              <div className="flex-1 h-px bg-border/60" />
            </div>
            <div className="flex flex-wrap gap-2">
              {followedLocal.map((f) => (
                <span key={f.id} className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-full border border-border bg-card text-xs font-sans text-foreground">
                  <Star size={11} weight="fill" className="text-amber-500 shrink-0" aria-hidden />
                  {f.to ? (
                    <button type="button" onClick={() => navigate(f.to!)} className="hover:text-secondary transition-colors cursor-pointer" title="Open its window">
                      {f.name ?? followedFallback(f.id)}
                    </button>
                  ) : (
                    <span>{f.name ?? followedFallback(f.id)}</span>
                  )}
                  <span className="text-[10px] font-mono text-muted-foreground">{f.kind}</span>
                  {f.name && (
                    <button type="button" onClick={() => openNote({ entityName: f.name, entityType: f.kind })} className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={`Write a note about ${f.name}`} title="Write a note about it">
                      <Plus size={10} weight="bold" />
                    </button>
                  )}
                  <button type="button" onClick={() => local.toggle(f.id)} className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label={`Stop following ${f.name ?? "it"}`} title="Stop following">
                    <Trash size={10} weight="bold" />
                  </button>
                </span>
              ))}
            </div>
            <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-1.5">Kept in this browser. One with no name was followed before names were kept: open it and press its star twice to name it.</p>
          </section>
        )}

        {/* Every page of the site: a note can be about the whole of one, and each says how many are. */}
        {(filterType === "All" || filterType === "Page") && !search && (
          <section className="mb-6" aria-label="A note on any page of the site">
            <div className="flex items-center gap-2 mb-2">
              <h2 className="text-[10px] font-bold font-sans text-muted-foreground uppercase tracking-widest">A note on any page of the site</h2>
              <div className="flex-1 h-px bg-border/60" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2">
              {SITE_SECTIONS.map((s) => {
                const n = aboutPage(s);
                return (
                  <div key={s.to} className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 min-w-0">
                    <button type="button" onClick={() => navigate(s.to)} className="flex-1 min-w-0 text-left cursor-pointer group" title={`Open ${s.label}`}>
                      <span className="flex items-center gap-1 text-xs font-semibold font-sans text-foreground group-hover:text-secondary transition-colors">
                        <span className="truncate">{s.label}</span>
                        <ArrowRight size={10} weight="bold" className="shrink-0 text-muted-foreground" aria-hidden />
                      </span>
                      <span className="block text-[10px] font-sans text-muted-foreground truncate">{n ? `${n} ${n === 1 ? "note" : "notes"} · ` : ""}{s.holds}</span>
                    </button>
                    <button type="button" onClick={() => openNote({ entityName: s.label, entityType: "Page" })} className="p-1.5 rounded-full border border-border text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer shrink-0" aria-label={`Write a note about ${s.label}`} title="Write a note about this page">
                      <Plus size={11} weight="bold" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

      </div>
    </div>
  );
}

function NoteCard({ note, formatDate, onDelete, isMutating }: {
  note: Note;
  formatDate: (d: string) => string;
  onDelete: (note: Note) => void;
  isMutating: boolean;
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
  const noteLinks = note.links.filter((url) => !sitePath(url));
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
            {note.title || "Untitled Note"}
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
          <button
            onClick={() => onDelete(note)}
            disabled={isMutating}
            className="p-1 text-muted-foreground hover:text-destructive transition-colors duration-150 disabled:opacity-40"
            aria-label={`Delete note: ${note.title || "Untitled"}`}
          >
            <Trash size={15} weight="bold" />
          </button>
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
