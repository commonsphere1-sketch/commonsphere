/**
 * Everything a reader has saved and bookmarked, on their Dashboard, as asked: the countries, states, cities and municipalities,
 * leaders, alliances and economies they follow with a star, the articles they have bookmarked, and their notes, comparisons
 * among them - on one row that moves sideways, and one line of what it shows.
 *
 * Each is the card it has where it is kept: a place's with its figures as they stand now (FollowedPlaces), an article's as a
 * news story (StoryCard), a note's as in My Notes (NoteCard). All of them together take one of each kind in turn, so that a
 * long list of one kind does not push the others out of sight. Taking a star or a bookmark off takes the thing off the row.
 *
 * It keeps nothing of its own: stars, bookmarks and notes live where they did, in the reader's account or in this browser.
 */
import { type ReactNode, useLayoutEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookmarkSimple, Buildings, CaretLeft, CaretRight, CurrencyDollar, Flag, Handshake, MapPin, Newspaper, NotePencil, SquaresFour, Star, User } from "@phosphor-icons/react";
import { useAuth } from "../contexts/AuthContext";
import { useNotesStore } from "../lib/notesStore";
import { placeTag } from "../lib/headlineBasics";
import { useSavedArticles } from "../lib/savedArticles";
import { useSideways } from "../lib/useSideways";
import { ChipLine } from "./ChipLine";
import { FOLLOWED_KINDS, FollowedCard, SavedCard, useEverythingFollowed, type FollowedKind } from "./FollowedPlaces";
import { NoteCard } from "./NoteCard";
import { StoryCard, storyOf } from "./StoryCard";

type Kind = FollowedKind | "Articles" | "Notes";
const KINDS: Kind[] = [...FOLLOWED_KINDS, "Articles", "Notes"];
const ICON: Record<Kind | "All", ReactNode> = {
  All: <SquaresFour size={12} weight="fill" aria-hidden />,
  Countries: <Flag size={12} weight="fill" aria-hidden />,
  States: <MapPin size={12} weight="fill" aria-hidden />,
  "Cities & municipalities": <Buildings size={12} weight="fill" aria-hidden />,
  Leaders: <User size={12} weight="fill" aria-hidden />,
  Alliances: <Handshake size={12} weight="fill" aria-hidden />,
  Economies: <CurrencyDollar size={12} weight="fill" aria-hidden />,
  Articles: <Newspaper size={12} weight="fill" aria-hidden />,
  Notes: <NotePencil size={12} weight="fill" aria-hidden />,
};
const day = (d: string) => new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export default function SavedEverything() {
  const { isConfigured, openAuth } = useAuth();
  const followed = useEverythingFollowed();
  const saved = useSavedArticles();
  const notes = useNotesStore();
  const side = useSideways();
  const { ref } = side;
  const [picked, setPicked] = useState<Kind | "All">("All");

  const all = useMemo(() => {
    const isArticle = new Set(saved.articles.map((a) => a.note.id));
    const of = new Map<Kind, { key: string; card: ReactNode }[]>(KINDS.map((k) => [k, []]));
    for (const s of followed.items)
      of.get(s.kind)!.push({
        key: s.key,
        card: s.watch ? (
          <FollowedCard item={s.watch} showType onOpen={() => followed.open(s)} />
        ) : (
          <SavedCard s={s} onOpen={() => followed.open(s)} onUnfollow={() => followed.unfollow(s.local!.id)} />
        ),
      });
    for (const a of saved.articles) of.get("Articles")!.push({ key: `article:${a.note.id}`, card: <StoryCard story={storyOf(a.h, false, placeTag(a.h.places))} said={a.said} /> });
    // A saved article is a note as well, and is shown once, as the article. A long note scrolls in its own card.
    for (const n of notes.notes)
      if (!isArticle.has(n.id))
        of.get("Notes")!.push({
          key: `note:${n.id}`,
          card: (
            <div className="max-h-[19rem] overflow-y-auto rounded-lg">
              <NoteCard note={n} formatDate={day} />
            </div>
          ),
        });
    return of;
  }, [followed, saved.articles, notes.notes]);

  const count = (k: Kind) => all.get(k)!.length;
  const kinds = KINDS.filter((k) => count(k) > 0);
  const total = kinds.reduce((n, k) => n + count(k), 0);
  // A kind whose last one has been taken off shows them all.
  const kind = picked !== "All" && !count(picked) ? "All" : picked;
  const shown = kind === "All" ? Array.from({ length: Math.max(0, ...kinds.map(count)) }, (_, i) => kinds.flatMap((k) => all.get(k)![i] ?? [])).flat() : all.get(kind)!;
  useLayoutEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: "instant" });
  }, [kind, ref]);

  const account = notes.mode === "account";
  const unread = [saved.error && "Your saved articles", notes.error && "Your notes"].filter(Boolean);
  const where = account
    ? "Countries, US states, articles and notes are in your account; cities, leaders, alliances and economies are in this browser."
    : isConfigured
      ? "Kept in this browser."
      : "Kept in this browser, until its data is cleared.";

  return (
    <section aria-labelledby="saved-everything" className="min-w-0">
      <div className="flex items-end gap-3 flex-wrap mb-2 px-1">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="saved-everything" className="text-base font-bold font-sans text-foreground">
            Saved and bookmarked
          </h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">
            {total ? where : "What you follow, bookmark and write is kept here."}
            {!account && isConfigured && total > 0 && (
              <>
                {" "}
                <button type="button" onClick={() => openAuth("signin")} className="font-semibold text-foreground/80 underline hover:text-foreground cursor-pointer">
                  Sign in
                </button>{" "}
                to keep countries, states, articles and notes on every device.
              </>
            )}
            {unread.length > 0 && ` ${unread.join(" and ")} could not be read just now.`}
          </p>
        </div>
        <Link to="/dashboard/notes" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          My Notes <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
        {total > 0 && (
          <div className="flex gap-1.5">
            {([-1, 1] as const).map((by) => (
              <button
                key={by}
                type="button"
                onClick={() => side.step(by)}
                disabled={by < 0 ? !side.left : !side.right}
                aria-label={by < 0 ? "Back along what you saved" : "On along what you saved"}
                title={by < 0 ? "Back" : "On"}
                className="flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
              >
                {by < 0 ? <CaretLeft size={14} weight="bold" aria-hidden /> : <CaretRight size={14} weight="bold" aria-hidden />}
              </button>
            ))}
          </div>
        )}
      </div>
      {kinds.length > 1 && (
        <ChipLine
          items={(["All", ...kinds] as (Kind | "All")[]).map((k) => ({ k, label: k, icon: ICON[k], n: k === "All" ? total : count(k) }))}
          value={kind}
          onPick={setPicked}
          label="What is shown of what you saved"
          noun="kinds"
          className="mb-2 px-1"
        />
      )}
      {/* Always drawn, so that the arrows know its room from the start; empty, it says how to fill it. */}
      <div ref={ref} role="group" aria-label="Saved and bookmarked - scrolls sideways" tabIndex={total ? 0 : -1} className="overflow-x-auto snap-x scroll-px-1 px-1 pt-1 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {total ? (
          <ul className="flex items-stretch gap-3 w-max">
            {shown.map((x) => (
              <li key={x.key} className="w-64 shrink-0 snap-start grid">
                {x.card}
              </li>
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-border bg-card px-4 py-3 text-[11px] font-sans text-muted-foreground leading-relaxed">
            {notes.isPending || saved.pending ? (
              "Reading what you have saved…"
            ) : (
              <>
                Nothing yet. Press the star <Star size={12} weight="fill" className="inline align-[-2px] text-amber-500" aria-hidden /> on a{" "}
                <Go to="/dashboard/countries">country</Go>, a <Go to="/dashboard/states">US state</Go>, a <Go to="/dashboard/cities">city</Go>, a <Go to="/dashboard/world-leaders">leader</Go> or an{" "}
                <Go to="/dashboard/economies">economy</Go>, the bookmark <BookmarkSimple size={12} weight="fill" className="inline align-[-2px] text-foreground" aria-hidden /> on a <Go to="/dashboard/news">news story</Go>, or write a{" "}
                <Go to="/dashboard/notes">note</Go>, and it is here the next time you open your Dashboard.
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const Go = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="font-semibold text-foreground/80 underline hover:text-foreground">
    {children}
  </Link>
);
