import { useEffect, useState, type MouseEvent } from "react";
import { BookmarkSimple } from "@phosphor-icons/react";
import type { Headline } from "../lib/headlineBasics";
import { useSavedArticles } from "../lib/savedArticles";

/**
 * The bookmark on a story, as asked: a press saves the article to the reader's notes, and another takes it out. `over` is the
 * button on a picture; without it, the button on the list's own ground. Its parent is the box its place is set in.
 */
export function SaveArticle({ h, over = false, className = "" }: { h: Headline; over?: boolean; className?: string }) {
  const { articleOf, save, remove, pending } = useSavedArticles();
  const saved = articleOf(h.url);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!problem) return;
    const t = setTimeout(() => setProblem(""), 6000);
    return () => clearTimeout(t);
  }, [problem]);
  const press = async (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || pending) return;
    setBusy(true);
    setProblem("");
    const r = await (saved ? remove(saved) : save(h));
    setBusy(false);
    if (!r.ok) setProblem(r.message ?? "This could not be saved just now.");
  };
  return (
    <>
      <button
        type="button"
        onClick={press}
        aria-pressed={!!saved}
        aria-busy={busy}
        aria-label={`Save to My Notes: ${h.title}`}
        title={saved ? "Saved in My Notes - press to take it out" : "Save to My Notes"}
        className={`z-[2] w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
          over ? "text-white bg-black/65 border border-white/30 hover:bg-black/90" : `hover:bg-muted ${saved ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`
        } ${className}`}
      >
        <BookmarkSimple size={15} weight={saved ? "fill" : "bold"} className={saved ? "text-amber-400" : ""} aria-hidden />
      </button>
      {problem && (
        <span role="alert" className="absolute z-[3] right-2 top-11 left-2 rounded-lg bg-black/90 border border-white/25 px-2.5 py-1.5 text-[10px] font-sans leading-snug text-white">
          {problem}
        </span>
      )}
    </>
  );
}
