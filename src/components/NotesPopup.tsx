import { useState, useRef, useEffect, useMemo } from "react";
import { ACCOUNT_LEFT, useAuth } from "../contexts/AuthContext";
import { useNoteActions, type Note } from "../lib/notesStore";
import { NOTE_IMAGES_MAX, prepareImage, readImages, writeImages, type NoteImage } from "../lib/noteImages";
import { VOICE_MAX_BYTES } from "../lib/supabaseData";
import {
  parseStored,
  sanitizeText,
  sanitizeUrl,
  validateNotePayload,
  LIMITS,
} from "../lib/security";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { followedNow } from "../lib/followedCities";
import { ARTICLE_KIND, NOTE_KINDS, followedKind, sectionOf, type NoteKind } from "../lib/noteKinds";
import { useFloatingButton } from "../lib/floatingButtons";
import { FIGURE_KIND, figureLink, figureName, isFigureLink, pickFigure } from "../lib/figureNotes";
import { setNotepadOpen, useNotepadOpen } from "../lib/notepad";
import { usePanelFocus } from "../lib/panelFocus";
import { StyledSelect } from "./StyledSelect";
import {
  Notebook,
  NotePencil,
  X,
  CaretDown,
  CaretUp,
  FloppyDisk,
  Spinner,
  Link,
  Plus,
  Trash,
  Microphone,
  StopCircle,
  Play,
  Pause,
  ImageSquare,
  Crosshair,
} from "@phosphor-icons/react";

export function NotesPopup() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  usePanelFocus(open, panelRef, "[data-tour='notes']");
  const [buttonShown] = useFloatingButton("notes");
  const padOpen = useNotepadOpen();
  const [minimized, setMinimized] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [entityName, setEntityName] = useState("");
  const [entityType, setEntityType] = useState("");
  /* The place locked in on the dashboard first, then anything pinned. Read
     when the popup opens rather than once at mount, so a country followed a
     moment ago is already here. Same localStorage keys the dashboard
     carousel and the pinned strip write. */
  const savedPlaces = useMemo(() => {
    if (!open) return [];
    const read = (key: string): string[] => {
      try {
        const raw = localStorage.getItem(key);
        const ids = parseStored(raw, "[]") as string[];
        return Array.isArray(ids) ? ids : [];
      } catch {
        return [];
      }
    };
    let focus: { kind?: string; id?: string } = {};
    try {
      focus = (parseStored(localStorage.getItem("cs_focus"), "{}") as typeof focus) ?? {};
    } catch {
      focus = {};
    }
    const out: { name: string; type: string; followed: boolean }[] = [];
    const push = (name: string | undefined, type: string, followed: boolean) => {
      if (name && !out.some((p) => p.name === name)) out.push({ name, type, followed });
    };
    if (focus.id) {
      const pool = focus.kind === "state" ? usStatesData : countriesData;
      push(pool.find((x) => x.id === focus.id)?.name, focus.kind === "state" ? "State" : "Country", true);
    }
    for (const id of read("cs_pinned_countries"))
      push(countriesData.find((c) => c.id === id)?.name, "Country", false);
    for (const id of read("cs_pinned_states"))
      push(usStatesData.find((s) => s.id === id)?.name, "State", false);
    // The cities and municipalities followed with a star, by the names kept with them.
    for (const f of followedNow()) if (f.about) push(f.about.name, followedKind(f.id), false);
    return out.slice(0, 10);
  }, [open]);
  /** The page the popup was opened on: a note can be about the whole of it. */
  const here = useMemo(() => (open ? sectionOf(window.location.pathname) : null), [open]);
  /** What a note is about, named by hand, with its kind: for an economy, a leader, a policy - anything the chips do not offer. */
  const [aboutName, setAboutName] = useState("");
  const [aboutKind, setAboutKind] = useState<NoteKind>("Country");
  const setAbout = () => {
    const name = sanitizeText(aboutName).slice(0, 120);
    if (!name) return;
    setEntityName(name);
    setEntityType(aboutKind);
    setAboutName("");
  };
  const [linkInput, setLinkInput] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  /* The figure the note is on, as asked: picked by pointing at it (lib/figureNotes), kept as a link of its own that the
     links list does not show; the figure then shows the note under the pointer. */
  const [figureAt, setFigureAt] = useState("");
  const [picking, setPicking] = useState(false);
  const pick = async () => {
    setPicking(true);
    const a = await pickFigure();
    setPicking(false);
    if (a) {
      setFigureAt(figureLink(a));
      setEntityName(figureName(a));
      setEntityType(FIGURE_KIND);
    }
    setMinimized(false);
    requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
  };
  /* The note being edited, as asked: opened from its card on My Notes, its fields filled in; saved where it lives. */
  const [editing, setEditing] = useState<Pick<Note, "id" | "source" | "voicePath"> | null>(null);
  /* Its images, as asked: added here, kept in this browser (lib/noteImages), shown small with a way to take one off. */
  const [images, setImages] = useState<NoteImage[]>([]);
  const imageInput = useRef<HTMLInputElement | null>(null);
  const previews = useMemo(() => images.map((i) => ({ id: i.id, name: i.name, url: URL.createObjectURL(i.blob) })), [images]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);
  const addImages = async (files: FileList | null) => {
    if (!files) return;
    const room = NOTE_IMAGES_MAX - images.length;
    if (room <= 0) {
      setInputError(`A note holds up to ${NOTE_IMAGES_MAX} images.`);
      return;
    }
    const ready: NoteImage[] = [];
    const problems: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      const r = await prepareImage(file);
      if ("error" in r) problems.push(r.error);
      else ready.push(r);
    }
    if (files.length > room) problems.push(`Only ${room} more could be added: a note holds up to ${NOTE_IMAGES_MAX} images.`);
    setInputError(problems.join(" "));
    setImages((prev) => [...prev, ...ready].slice(0, NOTE_IMAGES_MAX));
  };
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  // Voice recording
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  /* The recording itself, uploaded with the note. audioUrl is only a local
     object URL for playing it back here, and dies with the page. */
  const audioBlobRef = useRef<Blob | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  /* The recording being made: its recorder, its hold on the microphone, and whether it is wanted once it ends. */
  const takeRef = useRef<{ mr: MediaRecorder; stream: MediaStream; keep: boolean } | null>(null);
  /** Counts the presses of record, so that a permission given after the reader has moved on starts nothing. */
  const askedRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { isConfigured, openAuth } = useAuth();
  const { create, update, mode } = useNoteActions();
  const canRecord = mode === "account";
  const [inputError, setInputError] = useState("");

  // Listen for open-notes-popup events dispatched by entity modals
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        entityName?: string;
        entityType?: string;
        links?: string[];
        /** A note to edit, from its card on My Notes: its fields are filled in, and Save keeps it where it lives. */
        edit?: Note;
        /** From the notepad: as it was left, with whatever was being written. */
        keep?: boolean;
      };
      if (detail.keep) {
        setOpen(true);
        setMinimized(false);
        return;
      }
      if (detail.edit) {
        const n = detail.edit;
        setEditing({ id: n.id, source: n.source, voicePath: n.voicePath });
        setTitle(n.title);
        setContent(n.content);
        setEntityName(n.entityName ?? "");
        setEntityType(n.entityType ?? "");
        const all = n.links.map((u) => sanitizeUrl(String(u))).filter((u): u is string => u !== null);
        setLinks(all.filter((u) => !isFigureLink(u)).slice(0, LIMITS.NOTE_MAX_LINKS));
        setFigureAt(all.find(isFigureLink) ?? "");
        setLinkInput("");
        setInputError("");
        setImages([]);
        void readImages(n.id).then(setImages);
        setOpen(true);
        setMinimized(false);
        return;
      }
      setEditing(null);
      setFigureAt("");
      setEntityName(detail.entityName ?? "");
      setEntityType(detail.entityType ?? "");
      // Links it is opened with - a comparison's link back to itself - checked as a link typed in is.
      if (Array.isArray(detail.links)) {
        const given = detail.links.map((u) => sanitizeUrl(String(u))).filter((u): u is string => u !== null);
        setLinks(given.slice(0, LIMITS.NOTE_MAX_LINKS));
      }
      setOpen(true);
      setMinimized(false);
    };
    window.addEventListener("open-notes-popup", handler);
    return () => window.removeEventListener("open-notes-popup", handler);
  }, []);

  const addLink = () => {
    // The figure a note is on is kept as one of its links, so it takes one of the ten.
    const room = LIMITS.NOTE_MAX_LINKS - (entityType === FIGURE_KIND && figureAt ? 1 : 0);
    if (links.length >= room) {
      setInputError(room < LIMITS.NOTE_MAX_LINKS ? `A note on a figure keeps up to ${room} other links.` : `Maximum ${LIMITS.NOTE_MAX_LINKS} links allowed.`);
      return;
    }
    const sanitized = sanitizeUrl(linkInput.trim());
    if (!sanitized) {
      setInputError("Invalid URL. Only http/https links are allowed.");
      return;
    }
    setInputError("");
    setLinks((prev) => [...prev, sanitized]);
    setLinkInput("");
  };

  const removeLink = (idx: number) =>
    setLinks((prev) => prev.filter((_, i) => i !== idx));

  const startRecording = async () => {
    const asked = ++askedRef.current;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mic = stream;
      // Allowed only after the notes were closed, or put away: the microphone is let go of, and nothing is recorded.
      if (askedRef.current !== asked) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      const mr = new MediaRecorder(mic);
      const take = { mr, stream: mic, keep: true };
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      // However it ends - the square, the notes closed, the permission taken back - the microphone is off after it.
      mr.onstop = () => {
        mic.getTracks().forEach((t) => t.stop());
        if (takeRef.current === take) {
          takeRef.current = null;
          setIsRecording(false);
          if (timerRef.current) clearInterval(timerRef.current);
        }
        if (!take.keep) return;
        /* The type the browser actually recorded in: WebM in Chrome, Ogg in
           Firefox, MP4 in Safari. Labelling them all WebM made Safari's
           unplayable elsewhere. */
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
        if (blob.size > VOICE_MAX_BYTES) {
          setInputError("That recording is over 10 MB. Record a shorter one.");
          return;
        }
        audioBlobRef.current = blob;
        setAudioUrl(URL.createObjectURL(blob));
      };
      mr.start();
      takeRef.current = take;
      setIsRecording(true);
      setRecordingSeconds(0);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(
        () => setRecordingSeconds((s) => s + 1),
        1000,
      );
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (askedRef.current === asked) alert("Microphone access denied or not available.");
    }
  };

  /** Ends a recording, and any wait for the microphone: what was said is kept with the note, or let go of. */
  const stopRecording = (keep = true) => {
    askedRef.current++;
    const take = takeRef.current;
    takeRef.current = null;
    if (take) {
      take.keep = keep;
      if (take.mr.state !== "inactive") take.mr.stop();
      take.stream.getTracks().forEach((t) => t.stop());
    }
    setIsRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  /* The microphone is on only while the notes are open to show it: closed, minimized, put aside to pick a figure, or
     turned to another note to edit, the recording ends, and is kept with the note it was made for. */
  const outOfSight = !open || minimized || picking || !!editing;
  useEffect(() => {
    if (outOfSight) stopRecording();
  }, [outOfSight]);

  /* Signed out, or the account deleted: a note begun and not saved is not left for whoever uses this browser next. A
     session that ends by itself keeps the words, but not the recording, which only an account can keep. */
  const dropRecording = () => {
    stopRecording(false);
    audioBlobRef.current = null;
    setAudioUrl((url) => {
      if (url) URL.revokeObjectURL(url);
      return null;
    });
    setIsPlaying(false);
  };
  useEffect(() => {
    if (!canRecord) dropRecording();
  }, [canRecord]);
  useEffect(() => {
    const onLeft = () => {
      dropRecording();
      setEditing(null);
      setTitle("");
      setContent("");
      setLinks([]);
      setLinkInput("");
      setEntityName("");
      setEntityType("");
      setFigureAt("");
      setImages([]);
      setInputError("");
      setOpen(false);
      setMinimized(false);
    };
    window.addEventListener(ACCOUNT_LEFT, onLeft);
    return () => window.removeEventListener(ACCOUNT_LEFT, onLeft);
  }, []);

  const togglePlay = () => {
    if (!audioRef.current || !audioUrl) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const clearRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioBlobRef.current = null;
    setAudioUrl(null);
    setIsPlaying(false);
  };

  const formatSecs = (s: number) =>
    `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  const handleSave = async () => {
    const cleanTitle = sanitizeText(title);
    const cleanContent = sanitizeText(content);

    // The figure's link first, so a note with ten links already keeps its figure; any link past the ten is said, below.
    const allLinks = [...(entityType === FIGURE_KIND && figureAt ? [figureAt] : []), ...links];
    const validation = validateNotePayload({
      title: cleanTitle,
      content: cleanContent,
      links: allLinks,
    });

    if (!validation.ok) {
      setInputError(validation.message);
      return;
    }

    setInputError("");
    setSaving(true);
    try {
      const fields = {
        title: cleanTitle,
        content: cleanContent,
        links: allLinks,
        entityName: entityName || undefined,
        entityType: entityType || undefined,
      };
      const result = editing ? await update(editing, fields) : await create({ ...fields, voice: audioBlobRef.current });
      const id = editing ? editing.id : (result as { id?: string }).id;
      if (!result.ok) {
        setInputError(result.message ?? "The note could not be saved.");
        return;
      }
      // Its images, kept in this browser by the note's id: set whole, so one taken off goes.
      if (id && (images.length || editing)) {
        const kept = await writeImages(id, images);
        if (!kept && images.length) {
          setInputError("The note was saved, but this browser would not keep its images.");
          return;
        }
      }
      setEditing(null);
      setImages([]);
      setTitle("");
      setContent("");
      setLinks([]);
      setLinkInput("");
      setEntityName("");
      setEntityType("");
      setFigureAt("");
      clearRecording();
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2000);
    } catch {
      setInputError("The note could not be saved. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  // The popup gone from the page, the microphone goes with it.
  useEffect(() => () => stopRecording(false), []);

  // Closed by its X or by Escape inside it: a note being edited is let go of; a new one's words are kept for next time.
  const close = () => {
    setOpen(false);
    setMinimized(false);
    if (editing) {
      setEditing(null);
      setTitle("");
      setContent("");
      setLinks([]);
      setLinkInput("");
      setEntityName("");
      setEntityType("");
      setFigureAt("");
      setImages([]);
      setInputError("");
    }
  };

  // The button, unless the reader has taken it off in Settings, as asked - there alone, not on the button itself. Off, the
  // popup still opens where a note is asked for - a place's window, a comparison, My Notes.
  if (picking) return null;
  if (!open) {
    return buttonShown ? (
      <button
        data-tour="notes"
        data-floating
        // The reader's own notepad, as asked, which has a way to Quick Note; pressed again, it is put away.
        onClick={() => setNotepadOpen(!padOpen)}
        className="notes-fab fixed bottom-4 right-4 z-50 w-9 h-9 rounded-full flex items-center justify-center hover:scale-105"
        aria-label={padOpen ? "Close your notepad" : "Open your notepad"}
        title={padOpen ? "Close your notepad" : "Your notepad"}
        aria-expanded={padOpen}
      >
        <NotePencil size={16} weight="fill" />
      </button>
    ) : null;
  }

  return (
    <div
      ref={panelRef}
      data-floating
      data-notes-panel
      role="dialog"
      aria-labelledby="notes-panel-title"
      tabIndex={-1}
      onKeyDown={(e) => {
        // Escape closes the notes, not a window open behind them; a list open inside them closes first.
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          close();
        }
      }}
      className="fixed bottom-6 right-6 z-50 rounded-xl shadow-2xl flex flex-col overflow-hidden modal-glass border focus:outline-none"
      style={{
        width: "17rem",
        maxHeight: minimized ? "48px" : "560px",
        transition: "max-height 0.2s ease",
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 modal-tile border-b border-border/40 shrink-0">
        <div className="flex items-center gap-2">
          <NotePencil size={18} weight="fill" className="text-secondary" />
          <span id="notes-panel-title" className="text-sm font-semibold font-sans text-foreground">
            {editing ? "Edit note" : "Quick Note"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              close();
              setNotepadOpen(true);
            }}
            className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors duration-150"
            aria-label="Open your notepad instead"
            title="Open your notepad instead"
          >
            <Notebook size={16} weight="bold" />
          </button>
          <button
            onClick={() => setMinimized((v) => !v)}
            className="p-1 rounded text-muted-foreground hover:text-foreground transition-colors duration-150"
            aria-label={minimized ? "Expand" : "Minimize"}
          >
            {minimized ? (
              <CaretUp size={16} weight="bold" />
            ) : (
              <CaretDown size={16} weight="bold" />
            )}
          </button>
          <button
            onClick={close}
            className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors duration-150"
            aria-label="Close notes popup"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!minimized && (
        <div className="flex flex-col flex-1 p-3 gap-2 overflow-y-auto">
          {/* The page it is taken on, offered with a press; or one figure on it, picked by pointing at it, as asked. */}
          {!entityName && (
            <div className="flex flex-wrap items-center gap-1">
              {here && (
                <button
                  onClick={() => {
                    setEntityName(here.label);
                    setEntityType("Page");
                  }}
                  className="px-2 py-0.5 rounded-full border border-border/60 text-[10px] font-sans text-muted-foreground hover:text-foreground hover:border-secondary/40 transition-colors"
                >
                  About this page · {here.label}
                </button>
              )}
              <button
                onClick={() => void pick()}
                title="Point at a figure on the page and press it: the note will show when the pointer is on that figure"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-border/60 text-[10px] font-sans text-muted-foreground hover:text-foreground hover:border-secondary/40 transition-colors"
              >
                <Crosshair size={10} weight="bold" />
                On a figure here
              </button>
            </div>
          )}
          {/* The places the reader already follows or pinned, so a note can
              be attached to one without typing it. Opened from a country
              page the entity is already set, but the popup is also opened
              from the corner of any page, where it is not. */}
          {!entityName && savedPlaces.length > 0 && (
            <div>
              <p className="text-[10px] font-sans text-muted-foreground mb-1">
                About one of yours?
              </p>
              <div className="flex flex-wrap gap-1">
                {savedPlaces.map((p) => (
                  <button
                    key={`${p.type}-${p.name}`}
                    onClick={() => {
                      setEntityName(p.name);
                      setEntityType(p.type);
                    }}
                    className="px-2 py-0.5 rounded-full border border-border/60 text-[10px] font-sans text-muted-foreground hover:text-foreground hover:border-secondary/40 transition-colors"
                  >
                    {p.followed ? "★ " : ""}
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* What the note is about, its name and its words in one box, as asked - three lines of the one note, parted by
              hairlines; each is still kept apart in the note, so My Notes can sort and show them. */}
          <div className="modal-tile border border-border/60 rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-secondary/50">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-border/60 min-h-[1.9rem]">
              {entityName ? (
                <>
                  <span className="text-[10px] font-sans text-secondary opacity-70">{entityType || "Entity"}:</span>
                  <span className="text-[10px] font-sans font-semibold text-secondary truncate">{entityName}</span>
                  <button
                    onClick={() => {
                      setEntityName("");
                      setEntityType("");
                      setFigureAt("");
                    }}
                    className="ml-auto text-secondary opacity-60 hover:opacity-100"
                    aria-label="Clear the place this note is about"
                  >
                    <X size={9} weight="bold" />
                  </button>
                </>
              ) : (
                <>
                  {/* The site's own drop-down (its frosted list, as the calendar's), as asked, not the browser's. */}
                  <StyledSelect
                    value={aboutKind}
                    onValueChange={(v) => setAboutKind(v as NoteKind)}
                    options={NOTE_KINDS.filter((k) => k !== FIGURE_KIND && k !== ARTICLE_KIND).map((k) => ({ value: k, label: k }))}
                    ariaLabel="What kind of thing the note is about"
                    triggerClassName="!text-[10px]"
                  />
                  <span className="text-[10px] text-muted-foreground/60" aria-hidden>
                    ·
                  </span>
                  <input
                    type="text"
                    value={aboutName}
                    onChange={(e) => setAboutName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), setAbout())}
                    onBlur={setAbout}
                    placeholder="what it is about…"
                    aria-label="What the note is about"
                    maxLength={120}
                    className="flex-1 min-w-0 bg-transparent border-none p-0 text-[10px] font-sans text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                </>
              )}
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Name my file…"
              aria-label="Name my file"
              maxLength={LIMITS.NOTE_TITLE}
              className="block w-full bg-transparent border-0 border-b border-border/60 px-2.5 py-1.5 text-xs font-semibold font-sans text-foreground placeholder:text-muted-foreground placeholder:font-normal focus:outline-none"
            />
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your note here…"
              aria-label="Write your note"
              rows={4}
              maxLength={LIMITS.NOTE_CONTENT}
              className="block w-full bg-transparent border-none px-2.5 py-1.5 text-xs font-sans text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
            />
          </div>
          {content.length > LIMITS.NOTE_CONTENT * 0.9 && (
            <p className="text-[10px] text-muted-foreground text-right font-mono">
              {content.length}/{LIMITS.NOTE_CONTENT}
            </p>
          )}

          {/* Links, images and voice, as asked: one section - the link's box with its +, an image button and a microphone
              beside it; the links, the images and the recording under it; one line saying where each is kept. */}
          <div>
            <p className="text-xs font-semibold font-sans text-muted-foreground uppercase tracking-wider mb-1 flex items-center gap-1">
              <Link size={11} weight="bold" /> Links, images and voice
              {images.length > 0 && <span className="font-mono font-normal normal-case">· {images.length}/{NOTE_IMAGES_MAX} images</span>}
            </p>
            <div className="flex gap-1.5 mb-1.5">
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addLink()}
                placeholder="https://…"
                aria-label="A link to add"
                maxLength={LIMITS.NOTE_LINK_URL}
                className="flex-1 min-w-0 modal-tile border border-border/60 rounded px-2 py-1 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-secondary/50"
              />
              <button
                onClick={addLink}
                disabled={!linkInput.trim()}
                aria-label="Add the link"
                title="Add the link"
                className="px-2 py-1 bg-secondary/20 rounded text-secondary hover:bg-secondary/30 transition-colors disabled:opacity-40"
              >
                <Plus size={12} weight="bold" />
              </button>
              <input
                ref={imageInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => {
                  void addImages(e.target.files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => imageInput.current?.click()}
                disabled={images.length >= NOTE_IMAGES_MAX}
                aria-label="Add images"
                title={images.length >= NOTE_IMAGES_MAX ? `A note holds up to ${NOTE_IMAGES_MAX} images` : "Add images: JPEG, PNG, WebP or GIF, kept in this browser"}
                className="px-2 py-1 bg-secondary/20 rounded text-secondary hover:bg-secondary/30 transition-colors disabled:opacity-40"
              >
                <ImageSquare size={12} weight="bold" />
              </button>
              {/* Record, or stop: an account keeps a recording; signed out, a press asks to sign in. */}
              <button
                type="button"
                onClick={() => (isRecording ? stopRecording() : canRecord ? void startRecording() : isConfigured ? openAuth("signin") : undefined)}
                disabled={!!editing || !!audioUrl || (!canRecord && !isConfigured)}
                aria-label={isRecording ? "Stop recording" : "Record a voice note"}
                title={
                  editing
                    ? "A recording is added to a new note, not to one being edited"
                    : audioUrl
                      ? "One recording to a note: take it off to record again"
                      : canRecord
                        ? isRecording
                          ? "Stop recording"
                          : "Record a voice note"
                        : isConfigured
                          ? "Sign in to keep voice recordings with your notes"
                          : "Voice recordings need an account"
                }
                className={`px-2 py-1 rounded transition-colors disabled:opacity-40 ${isRecording ? "bg-destructive/20 text-destructive hover:bg-destructive/30" : "bg-secondary/20 text-secondary hover:bg-secondary/30"}`}
              >
                {isRecording ? <StopCircle size={12} weight="fill" /> : <Microphone size={12} weight="bold" />}
              </button>
            </div>
            {links.length > 0 && (
              <ul className="flex flex-col gap-0.5 mb-1.5">
                {links.map((url, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between gap-1.5 bg-muted rounded px-2 py-1"
                  >
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-secondary truncate hover:underline flex-1 min-w-0"
                    >
                      {url}
                    </a>
                    <button
                      onClick={() => removeLink(i)}
                      aria-label="Take the link off"
                      className="shrink-0 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash size={11} weight="bold" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {isRecording && (
              <p className="text-xs font-mono text-destructive animate-pulse mb-1.5">{formatSecs(recordingSeconds)} recording… press the square to stop</p>
            )}
            {audioUrl && (
              <div className="flex items-center gap-1.5 bg-muted rounded px-2.5 py-1.5 mb-1.5">
                <audio ref={audioRef} src={audioUrl} onEnded={() => setIsPlaying(false)} />
                <button onClick={togglePlay} className="text-secondary hover:text-secondary/80 transition-colors" aria-label={isPlaying ? "Pause" : "Play"}>
                  {isPlaying ? <Pause size={14} weight="fill" /> : <Play size={14} weight="fill" />}
                </button>
                <span className="text-xs font-mono text-muted-foreground flex-1 flex items-center gap-1">
                  <Microphone size={11} weight="fill" aria-hidden /> Voice note
                </span>
                <button onClick={clearRecording} className="text-muted-foreground hover:text-destructive transition-colors" aria-label="Take the recording off">
                  <Trash size={11} weight="bold" />
                </button>
              </div>
            )}
            {previews.length > 0 && (
              <ul className="grid grid-cols-3 gap-1.5 mb-1.5">
                {previews.map((p) => (
                  <li key={p.id} className="relative group/img">
                    <img src={p.url} alt={p.name} className="w-full h-16 object-cover rounded border border-border/60" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((i) => i.id !== p.id))}
                      className="absolute top-1 right-1 p-0.5 rounded-full bg-background/80 text-muted-foreground hover:text-destructive transition-colors"
                      aria-label={`Take ${p.name} off the note`}
                    >
                      <X size={9} weight="bold" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[10px] font-sans text-muted-foreground leading-snug">
              Images: JPEG, PNG, WebP or GIF, up to {NOTE_IMAGES_MAX}; kept in this browser only. Voice:{" "}
              {editing ? (
                editing.voicePath ? "its recording is kept as it is; an edit does not change it." : "added to a new note, not to one being edited."
              ) : canRecord ? (
                "one recording, up to 10 MB, kept with your account. Record only yourself, or people who have agreed."
              ) : isConfigured ? (
                <>
                  <button onClick={() => openAuth("signin")} className="text-secondary font-semibold hover:underline">
                    sign in
                  </button>{" "}
                  to keep recordings with your notes.
                </>
              ) : (
                "recordings need an account, which this site does not offer yet."
              )}
            </p>
          </div>

          {/* Validation error */}
          {inputError && (
            <p className="text-[10px] text-destructive bg-destructive/10 border border-destructive/20 rounded px-2 py-1">
              {inputError}
            </p>
          )}

          {/* Save */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {savedMsg ? (
              <span className="text-xs text-success font-sans">
                {editing ? "Changes saved!" : "Note saved!"}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground font-sans">
                {(editing ? editing.source === "account" : mode === "account") ? "Saves to your account" : "Saves in this browser"}
              </span>
            )}
            <button
              onClick={handleSave}
              disabled={!content.trim() || saving || isRecording}
              title={isRecording ? "Stop the recording first, to save it with the note" : undefined}
              className="flex items-center gap-1.5 bg-secondary text-secondary-foreground px-3 py-1.5 rounded text-xs font-sans font-normal hover:bg-secondary/80 disabled:opacity-50 transition-colors duration-150"
            >
              {saving ? (
                <Spinner size={13} className="animate-spin" />
              ) : (
                <FloppyDisk size={13} weight="fill" />
              )}
              {editing ? "Save changes" : "Save Note"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
