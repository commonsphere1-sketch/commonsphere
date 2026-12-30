import type { ReactNode } from "react";
import { Star } from "@phosphor-icons/react";
import { ago, flagOfPlace, placeName, type Headline, type HeadlineTag } from "../lib/headlineBasics";
import { headlineMark, type HeadlineMark } from "../lib/headlineMarks";
import { CONDITIONS, conditionOf } from "../lib/newsConditions";
import { SaveArticle } from "./SaveArticle";

/**
 * A headline as a news story's card, as asked: on the News page's front, and in the row a headlines banner opens into.
 *
 * An outlet's photographs are its own: the site keeps a headline, its link, its outlet and its time and nothing else, so no
 * picture here is the story's. Each is the flag of the place the headline names - two, where it names two - or, where it names
 * none, its subject's icon on the subject's colour (lib/headlineMarks.ts). Its subject is the condition of the place it is about
 * (lib/newsConditions.ts); a headline about none of them is given none.
 */
export type Story = { h: Headline; flags: string[]; topic: { label: string; mark: HeadlineMark } | null; star: boolean; tag: HeadlineTag | null };

const TOPICS = new Map(CONDITIONS.filter((c) => c.id !== "other").map((c) => [c.id, { label: c.label, mark: headlineMark(c.label) }]));
const NO_TOPIC = headlineMark("");

/** The flags of the places a headline names, two at most; a US state's stands before the country's its desk adds. */
function flagsOf(h: Headline): string[] {
  const named = h.places.filter((p) => placeName(p) !== null);
  const state = named.some((p) => p.startsWith("s:"));
  return named.filter((p) => !(state && p === "c:US")).slice(0, 2).map(flagOfPlace);
}

export const storyOf = (h: Headline, star: boolean, tag: HeadlineTag | null): Story => ({
  h,
  flags: flagsOf(h),
  topic: TOPICS.get(conditionOf(h)) ?? null,
  star,
  tag,
});

const Flag = ({ code, width }: { code: string; width: number }) => (
  <img
    src={`https://flagcdn.com/w${width}/${code}.png`}
    alt=""
    loading="lazy"
    decoding="async"
    className="w-full h-full object-cover"
    onError={(e) => (e.currentTarget.style.visibility = "hidden")}
  />
);

/** A story's picture: its place's flag, two places' flags cut on a slant, or its subject's icon. It says nothing the words beside it do not. */
export function StoryPicture({ story, width }: { story: Story; width: number }) {
  const mark = story.topic?.mark ?? NO_TOPIC;
  const Mark = mark.icon;
  if (!story.flags.length)
    return (
      <span className="absolute inset-0 flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${mark.color}, color-mix(in srgb, ${mark.color} 45%, #101010))` }} aria-hidden>
        <Mark size={44} weight="fill" className="text-white/80" />
      </span>
    );
  if (story.flags.length === 1)
    return (
      <span className="absolute inset-0 bg-muted" aria-hidden>
        <Flag code={story.flags[0]} width={width} />
      </span>
    );
  return (
    <span className="absolute inset-0 bg-muted" aria-hidden>
      <span className="absolute inset-y-0 left-0 w-[58%] [clip-path:polygon(0_0,100%_0,72%_100%,0_100%)]">
        <Flag code={story.flags[0]} width={width} />
      </span>
      <span className="absolute inset-y-0 right-0 w-[58%] [clip-path:polygon(29%_0,100%_0,100%_100%,1%_100%)]">
        <Flag code={story.flags[1]} width={width} />
      </span>
    </span>
  );
}

/** The story's subject, on its picture: the icon in the subject's colour and its name. */
export function TopicChip({ story }: { story: Story }) {
  if (!story.topic) return null;
  const Mark = story.topic.mark.icon;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-[10px] font-semibold font-sans text-white bg-black/70 border border-white/25">
      <span className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: story.topic.mark.color }} aria-hidden>
        <Mark size={10} weight="fill" />
      </span>
      {story.topic.label}
    </span>
  );
}

export const StarMark = () => <Star size={12} weight="fill" className="text-amber-500 shrink-0" role="img" aria-hidden={false} aria-label="A place you follow" />;

/**
 * One story as a card, linking to its outlet, with a bookmark that saves it to the reader's notes. A saved one says its outlet
 * and day as its note does (`said`), and has what can be done with it at its foot (`foot`).
 */
export function StoryCard({ story, said, foot }: { story: Story; said?: string; foot?: ReactNode }) {
  const { h, tag } = story;
  return (
    <div className="relative h-full flex flex-col overflow-hidden rounded-xl border border-border bg-background/60 transition-[background-color,border-color,box-shadow] duration-200 hover:bg-background/80 hover:border-secondary/40 hover:shadow-lg">
    <a
      href={h.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`${h.title} - ${h.outlet}`}
      className="group flex-1 flex flex-col min-w-0 focus-visible:outline-offset-[-3px]"
    >
      <span className="relative block shrink-0 overflow-hidden h-24">
        <StoryPicture story={story} width={320} />
        <span className="absolute left-2 bottom-2">
          <TopicChip story={story} />
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-2 min-w-0 p-3">
        <span className="font-sans font-semibold text-foreground leading-snug group-hover:underline underline-offset-2 text-[13px] line-clamp-4">
          {h.title}
          <span className="sr-only">.</span>
        </span>
        <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1">
          {story.star && <StarMark />}
          {tag && <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${tag.tone}`}>{tag.text}</span>}
          <span className="text-[10px] font-sans text-muted-foreground">
            {tag && <span className="sr-only">, </span>}
            {said ?? `${h.outlet} · ${ago(h.published_at)}`}
          </span>
        </span>
      </span>
    </a>
      <SaveArticle h={h} over className="absolute top-2 right-2" />
      {foot}
    </div>
  );
}
