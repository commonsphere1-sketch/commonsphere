import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BookmarkSimple, Check, NotePencil, SquaresFour } from "@phosphor-icons/react";
import { MOST_PLACED, STANDARD, placedBlock, useDashboardLayout } from "../lib/dashboardLayout";
import { placeTag } from "../lib/headlineBasics";
import { useSavedArticles, type SavedArticle } from "../lib/savedArticles";
import { useStayPut } from "../lib/stayPut";
import { NoneFit, SECTION_TOP, SectionBar, useNarrow } from "./NewsSectionBar";
import { StoryCard, storyOf } from "./StoryCard";

/**
 * The articles a reader has saved, at the top of the News page, as asked: a row of their cards, newest first. Each is a note in
 * My Notes: from here it can be written on, or its card put on the reader's Dashboard, first on the page as a card placed there is.
 * Once there are any, they have the bar each section has, as asked (NewsSectionBar): the subject, and words to look for.
 */
const ACT = "flex-1 inline-flex items-center justify-center gap-1 px-2 py-2 text-[10px] font-semibold font-sans transition-colors cursor-pointer hover:bg-muted";

export function SavedArticles() {
  const { uid, articles, pending, error } = useSavedArticles();
  const { blocks, save, kept } = useDashboardLayout(uid);
  const [said, setSaid] = useState("");
  const narrow = useNarrow();
  const box = useRef<HTMLDivElement>(null);
  useStayPut(box, `${narrow.subject}|${narrow.q}`, { start: SECTION_TOP });
  const held = useMemo(() => articles.map((a) => a.h), [articles]);
  const shown = narrow.on ? articles.filter((a) => narrow.keep(a.h)) : articles;
  const page = blocks ?? STANDARD;
  const onPage = (a: SavedArticle) => page.some((b) => b.kind === "note" && b.ref === a.note.id);
  const place = (a: SavedArticle) => {
    if (onPage(a)) {
      save(page.filter((b) => !(b.kind === "note" && b.ref === a.note.id)));
      setSaid("Taken off your Dashboard. It is still in My Notes.");
    } else if (page.filter((b) => b.kind !== "section").length >= MOST_PLACED) {
      setSaid(`Your Dashboard holds up to ${MOST_PLACED} cards of your own. Take one off to make room.`);
    } else {
      save([placedBlock("note", a.note.id), ...page]);
      setSaid(uid ? "On your Dashboard, at the top." : "On your Dashboard, at the top, until you close this tab. Sign in to keep your Dashboard.");
    }
  };

  if (error) return <p className="rounded-2xl border border-border bg-card px-4 py-3 text-[11px] font-sans text-muted-foreground">Your saved articles could not be read just now.</p>;
  if (!articles.length)
    return (
      <p className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-4 py-3 text-[11px] font-sans text-muted-foreground leading-snug">
        <BookmarkSimple size={16} weight="bold" className="shrink-0 text-foreground" aria-hidden />
        {pending ? "Reading your saved articles…" : "Press the bookmark on a story and it is kept here and in My Notes. From here it can go on your Dashboard too."}
      </p>
    );
  return (
    <div ref={box}>
      <SectionBar label="Which saved articles are shown" rows={held} narrow={narrow} changed={narrow.on} onClear={narrow.clear} />
      {!shown.length ? (
        <NoneFit onClear={narrow.clear} />
      ) : (
        <section aria-label="Saved articles" className="rounded-2xl border border-border bg-card">
          <p className="px-4 pt-3 text-[11px] font-sans text-muted-foreground leading-snug">
            <strong className="font-semibold text-foreground">
              {articles.length.toLocaleString("en-US")} saved {articles.length === 1 ? "article" : "articles"}
            </strong>
            , kept in{" "}
            <Link to="/dashboard/notes" className="font-semibold text-foreground/80 underline hover:text-foreground">
              My Notes
            </Link>
            {uid ? ", in your account." : ", in this browser."} <span role="status">{kept ? said : "This browser would not keep your Dashboard: it lasts until you leave the page."}</span>
          </p>
          <div className="relative overflow-x-auto snap-x scroll-px-4 px-4 pt-2.5 pb-4" tabIndex={0} role="group" aria-label="Saved articles - scrolls sideways">
            <ul className="flex items-stretch gap-3 w-max">
              {shown.map((a) => {
                const on = onPage(a);
                return (
                  <li key={a.note.id} className="w-64 shrink-0 snap-start">
                    <StoryCard
                      story={storyOf(a.h, false, placeTag(a.h.places))}
                      said={a.said}
                      foot={
                        <div className="flex border-t border-border divide-x divide-border">
                          <button type="button" onClick={() => place(a)} aria-pressed={on} title={on ? "Take it off your Dashboard" : "Put it on your Dashboard"} className={`${ACT} ${on ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                            {on ? <Check size={12} weight="bold" aria-hidden /> : <SquaresFour size={12} weight="fill" aria-hidden />} {on ? "On Dashboard" : "Dashboard"}
                          </button>
                          <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent("open-notes-popup", { detail: { edit: a.note } }))}
                            title="Open its note, to write on it"
                            className={`${ACT} text-muted-foreground hover:text-foreground`}
                          >
                            <NotePencil size={12} weight="fill" aria-hidden /> Write a note
                          </button>
                        </div>
                      }
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
