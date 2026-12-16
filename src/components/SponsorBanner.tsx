/**
 * A banner placed for a set run of days by a candidate, a nonprofit or an outreach initiative, as asked. It can stand on
 * the Dashboard, in a country's window or in a US state's window. It takes the World card's form:
 * - the advertiser's picture behind the card;
 * - their logo, name and a short line at its head;
 * - a personal picture of theirs on a card of its own;
 * - one large statement in their own words, a supporting statement under it in smaller type, and their key points as
 *   bullets beside them;
 * - up to three links to their own pages;
 * - their social accounts, as asked, as many as they need: an icon each, beside the links (SPONSOR_SOCIALS).
 *
 * Pressed, it opens a window of the advertiser's own, as asked (SponsorWindow). The window holds their personal picture,
 * their mission statement, up to four sections they head and write themselves, and their key points, links and social
 * accounts, over a picture they choose.
 *
 * Every banner has a first day and a last, as booked: it shows from the one to the other and then comes down by itself
 * (isLive). It is always marked as an advertisement, and a candidate's as a paid political one with the "Paid for by"
 * line they give, word for word; the window is marked the same and says until when it is shown. Its links carry
 * rel="sponsored". Up to three banners share a place and take turns (SponsorSlot).
 */
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Butterfly,
  FacebookLogo,
  HandHeart,
  InstagramLogo,
  LinkedinLogo,
  Megaphone,
  Pause,
  Play,
  ThreadsLogo,
  TiktokLogo,
  UsersThree,
  X,
  XLogo,
  YoutubeLogo,
  type Icon,
} from "@phosphor-icons/react";
import { WindowTitle } from "./WindowTitle";
import { lockScroll } from "../lib/scrollLock";

export type SponsorKind = "candidate" | "nonprofit" | "outreach";

export interface Sponsor {
  id: string;
  kind: SponsorKind;
  /** Where it is booked: "dash" for the Dashboard, "c:CA" for a country's window, "s:md" for a US state's. */
  at: string;
  /** Its first and last day shown, inclusive (YYYY-MM-DD, as the day is in Maryland): it comes down after the last. */
  starts: string;
  ends: string;
  name: string;
  /** The short line in the chip beside the name. */
  line: string;
  /** Where it is shown, for its mark: "Maryland", "Canada"; empty on the Dashboard. */
  place: string;
  /** The advertiser's picture, behind the whole card. */
  image?: string;
  /** Their logo, beside the name; the kind's icon stands there without one. */
  logo?: string;
  /** A personal picture of theirs - a candidate's photograph, a team's - on a card of its own, on the banner and in its window. */
  portrait?: string;
  /** The card's glow when pointed at. */
  colour: string;
  /** The one large statement, in their own words. */
  statement: string;
  /** A supporting statement under it, in smaller type. */
  support: string;
  /** Their key points, a bullet each. */
  points: string[];
  links: { label: string; url: string }[];
  /** Their social accounts, as asked: as many as they need, each the address of their page on the network they choose, in the order they add them. */
  socials?: { net: SponsorSocial; url: string }[];
  /** A candidate's "Paid for by" line, shown exactly as they give it. */
  paidFor?: string;
  /** The window the banner opens: their mission statement, ... */
  mission: string;
  /** ... the sections they head and write themselves, ... */
  sections: { heading: string; text: string }[];
  /** ... and the picture behind it; the banner's own where none is chosen. */
  windowImage?: string;
  /** A candidate's: their party, if they give one, and the day of the election (the banner comes down by it). */
  party?: string;
  electionDay?: string;
  /** An outreach initiative's: who runs it, its first and last day, and where it takes place. */
  runBy?: string;
  eventFrom?: string;
  eventTo?: string;
  venue?: string;
}

/**
 * Each kind as its banner and window name things, as asked - set up for what each is for:
 * - a candidate's key points are its priorities, and the head of its window its platform;
 * - a nonprofit's are how to help, under its mission;
 * - an outreach initiative's are how to take part, under what the initiative is.
 */
export const SPONSOR_KIND: Record<SponsorKind, { label: string; icon: Icon; mark: string; points: string; mission: string }> = {
  candidate: { label: "Candidate", icon: Megaphone, mark: "Paid political advertisement", points: "Priorities", mission: "Platform" },
  nonprofit: { label: "Nonprofit", icon: HandHeart, mark: "Sponsored", points: "How to help", mission: "Mission" },
  outreach: { label: "Outreach", icon: UsersThree, mark: "Sponsored", points: "How to take part", mission: "About the initiative" },
};

/** The particulars a kind shows beside its statement: a candidate's party and election day; an initiative's days, place and who runs it. */
export function sponsorDetails(s: Sponsor): string[] {
  if (s.kind === "candidate") return [s.party?.trim() ? s.party.trim() : "", s.electionDay ? `Election day ${sponsorDate(s.electionDay)}` : ""].filter(Boolean);
  if (s.kind === "outreach")
    return [
      s.eventFrom ? (s.eventTo && s.eventTo !== s.eventFrom ? `${sponsorDate(s.eventFrom)} to ${sponsorDate(s.eventTo)}` : sponsorDate(s.eventFrom)) : "",
      s.venue?.trim() ?? "",
      s.runBy?.trim() ? `Run by ${s.runBy.trim()}` : "",
    ].filter(Boolean);
  return [];
}

/** How much a banner and its window hold: on the banner, each short enough to read at a glance. */
export const SPONSOR_LIMITS = { points: 4, links: 3, sections: 4, name: 60, line: 40, label: 24, statement: 120, support: 240, point: 70, paidFor: 160, mission: 600, heading: 40, section: 800, weeks: 12, party: 40, runBy: 60, venue: 60, social: 200 } as const;

export type SponsorSocial = "x" | "instagram" | "facebook" | "tiktok" | "youtube" | "linkedin" | "threads" | "bluesky";

/**
 * The social networks a banner can show an account on, as asked, in the order the maker lists them. Each address must be on
 * the network's own site (hosts), so that an icon goes where it says. Bluesky has no icon of its own in the site's icon
 * set: its butterfly stands for it.
 */
export const SPONSOR_SOCIALS: Record<SponsorSocial, { label: string; icon: Icon; hosts: string[]; placeholder: string }> = {
  x: { label: "X", icon: XLogo, hosts: ["x.com", "twitter.com"], placeholder: "https://x.com/yourname" },
  instagram: { label: "Instagram", icon: InstagramLogo, hosts: ["instagram.com"], placeholder: "https://www.instagram.com/yourname" },
  facebook: { label: "Facebook", icon: FacebookLogo, hosts: ["facebook.com", "fb.com"], placeholder: "https://www.facebook.com/yourpage" },
  tiktok: { label: "TikTok", icon: TiktokLogo, hosts: ["tiktok.com"], placeholder: "https://www.tiktok.com/@yourname" },
  youtube: { label: "YouTube", icon: YoutubeLogo, hosts: ["youtube.com", "youtu.be"], placeholder: "https://www.youtube.com/@yourname" },
  linkedin: { label: "LinkedIn", icon: LinkedinLogo, hosts: ["linkedin.com"], placeholder: "https://www.linkedin.com/in/yourname" },
  threads: { label: "Threads", icon: ThreadsLogo, hosts: ["threads.com", "threads.net"], placeholder: "https://www.threads.com/@yourname" },
  bluesky: { label: "Bluesky", icon: Butterfly, hosts: ["bsky.app"], placeholder: "https://bsky.app/profile/yourname" },
};

/** A social account's address, as a link: only a secure (https://) address on the network's own site. */
export function socialUrl(net: SponsorSocial, u: string): string | null {
  const href = sponsorUrl(u);
  if (!href) return null;
  const x = new URL(href);
  return x.protocol === "https:" && SPONSOR_SOCIALS[net].hosts.some((h) => x.hostname === h || x.hostname.endsWith(`.${h}`)) ? href : null;
}

/** The glows an advertiser may choose from: the site's own colours. */
export const SPONSOR_COLOURS = ["#013ba6", "#0ea5e9", "#10b981", "#8b5cf6", "#d97706", "#e11d48"] as const;

/** Today, as a banner's days are counted: the day in Maryland, where the site is run (YYYY-MM-DD). */
export const sponsorDay = (at: Date = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(at);
/** A day so many days after another (YYYY-MM-DD). */
export const dayPlus = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** Whether a banner is shown on a day: from its first day to its last, inclusive. */
export const isLive = (s: Pick<Sponsor, "starts" | "ends">, day = sponsorDay()) => s.starts <= day && day <= s.ends;
/** A day as the site writes it: "4 January 2027". */
export const sponsorDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Only a full web address (https:// or http://) becomes a link. */
export function sponsorUrl(u: string): string | null {
  try {
    const x = new URL(u.trim());
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : null;
  } catch {
    return null;
  }
}

const LABEL = "text-[9px] font-mono uppercase tracking-widest text-muted-foreground";
const linksOf = (s: Sponsor) =>
  s.links.flatMap((l) => {
    const href = sponsorUrl(l.url);
    return href && l.label.trim() ? [{ label: l.label.trim(), href }] : [];
  });

function Links({ links }: { links: { label: string; href: string }[] }) {
  return (
    <>
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider border border-border rounded-full px-3 py-1 bg-background/40 text-foreground hover:border-muted transition-colors"
        >
          {l.label} <ArrowUpRight size={11} aria-hidden />
        </a>
      ))}
    </>
  );
}

const socialsOf = (s: Sponsor) =>
  (s.socials ?? []).flatMap(({ net, url }) => {
    const href = socialUrl(net, url);
    return href ? [{ net, href }] : [];
  });

/** Their social accounts, an icon each, as asked: round, as the site's own buttons are, and named for readers who do not see them. */
function Socials({ socials, name }: { socials: { net: SponsorSocial; href: string }[]; name: string }) {
  return (
    <>
      {socials.map(({ net, href }, i) => {
        const { label, icon: NetIcon } = SPONSOR_SOCIALS[net];
        return (
          <a
            key={`${i}-${href}`}
            href={href}
            target="_blank"
            rel="sponsored noopener noreferrer"
            aria-label={`${name} on ${label}`}
            title={label}
            className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-border bg-background/40 text-foreground hover:border-muted transition-colors"
          >
            <NetIcon size={14} aria-hidden />
          </a>
        );
      })}
    </>
  );
}

function Points({ points }: { points: string[] }) {
  return (
    <ul className="mt-1 space-y-1">
      {points.map((p, i) => (
        <li key={i} className="flex gap-2 text-sm font-semibold font-sans text-foreground leading-snug break-words">
          <span aria-hidden className="mt-[0.45em] w-1.5 h-1.5 rounded-full shrink-0 bg-foreground" />
          <span className="min-w-0">{p}</span>
        </li>
      ))}
    </ul>
  );
}

export function SponsorBanner({ s, className = "", onOpen }: { s: Sponsor; className?: string; /** Opens the window elsewhere; the banner opens its own without it. */ onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const show = onOpen ?? (() => setOpen(true));
  const kind = SPONSOR_KIND[s.kind];
  const KindIcon = kind.icon;
  const name = s.name.trim() || "Your name";
  const statement = s.statement.trim();
  const support = s.support.trim();
  const points = s.points.map((p) => p.trim()).filter(Boolean);
  const links = linksOf(s);
  const socials = socialsOf(s);
  const details = sponsorDetails(s);
  return (
    <>
      <article
        aria-label={`${kind.mark}: ${name}`}
        // Pressed anywhere but on a link or a button, it opens its window, as asked; the keyboard reaches it by "more".
        onClick={(e) => !(e.target as HTMLElement).closest("a, button") && show()}
        className={`cs-glow-card modal-tile relative overflow-hidden rounded-2xl p-5 min-w-0 cursor-pointer transition-all duration-200 hover:scale-[1.005] ${className}`}
        style={{ "--glow": s.colour } as CSSProperties}
      >
        {/* Their picture behind the whole card, dimmed as a place's flag is, so the writing reads over it. */}
        {s.image && <img src={s.image} alt="" aria-hidden loading="lazy" className="absolute inset-0 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none" />}
        <div className="relative flex flex-col gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            {s.logo ? <img src={s.logo} alt="" className="w-6 h-6 rounded object-cover shrink-0 border border-border" /> : <KindIcon size={20} weight="fill" className="text-foreground shrink-0" aria-hidden />}
            <h2 className="text-lg font-bold font-sans text-foreground leading-tight">{name}</h2>
            {s.line.trim() && <span className="text-xs border border-border px-2 py-0.5 rounded-full font-sans text-muted-foreground bg-background/40">{s.line}</span>}
            <span className="ml-auto text-[11px] font-sans text-muted-foreground flex items-center gap-1">
              <KindIcon size={12} aria-hidden /> {kind.mark}
              {s.place ? ` · ${s.place}` : ""} ·
              <button type="button" onClick={show} className="hover:text-foreground underline-offset-2 hover:underline cursor-pointer">
                more →
              </button>
            </span>
          </div>
          {/* Their personal picture on a card of its own, as asked; the statement large, the supporting one under it smaller, and the key points beside them, a bullet each. */}
          {(s.portrait || statement || support || points.length > 0 || details.length > 0) && (
            <div className="flex gap-4 items-start">
              {s.portrait && <img src={s.portrait} alt={name} loading="lazy" className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl object-cover shrink-0 border border-border shadow-md" />}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-3 flex-1 min-w-0">
                {(statement || support || details.length > 0) && (
                  <div className={`min-w-0 flex flex-col gap-1.5 ${points.length ? "md:col-span-2" : "md:col-span-3"}`}>
                    {details.length > 0 && <p className="text-[11px] font-semibold font-sans text-foreground/85">{details.join(" · ")}</p>}
                    {statement && <p className="text-xl font-bold font-sans text-foreground leading-snug break-words">{statement}</p>}
                    {support && <p className="text-sm font-sans text-muted-foreground leading-snug break-words">{support}</p>}
                  </div>
                )}
                {points.length > 0 && (
                  <div className={`min-w-0 ${statement || support || details.length ? "" : "md:col-span-3"}`}>
                    <p className="text-[11px] font-sans text-muted-foreground">{kind.points}</p>
                    <Points points={points} />
                  </div>
                )}
              </div>
            </div>
          )}
          {(links.length > 0 || socials.length > 0 || s.paidFor?.trim()) && (
            <div className="flex items-center gap-x-2 gap-y-2 flex-wrap">
              <Links links={links} />
              <Socials socials={socials} name={name} />
              {s.paidFor?.trim() && <span className="ml-auto text-[10px] font-sans text-muted-foreground">{s.paidFor}</span>}
            </div>
          )}
        </div>
      </article>
      {open && !onOpen && <SponsorWindow s={s} onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * The window a banner opens, as asked: the advertiser's own page on the site, over a picture they choose (the banner's
 * where they choose none). It holds:
 * - their name, short line and logo in the window's title bar;
 * - the advertisement mark, and the days it is shown;
 * - their personal picture, beside their mission statement;
 * - up to four sections they head and write;
 * - their key points, links and social accounts;
 * - a candidate's "Paid for by" line.
 * It is the site's window: Escape, the cross or a press outside closes it.
 */
export function SponsorWindow({ s, onClose }: { s: Sponsor; onClose: () => void }) {
  useEffect(() => {
    const unlock = lockScroll();
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", key);
    return () => {
      unlock();
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  const kind = SPONSOR_KIND[s.kind];
  const KindIcon = kind.icon;
  const name = s.name.trim() || "Your name";
  const picture = s.windowImage ?? s.image;
  const mission = s.mission.trim();
  const sections = s.sections.filter((x) => x.heading.trim() || x.text.trim());
  const statement = s.statement.trim();
  const support = s.support.trim();
  const points = s.points.map((p) => p.trim()).filter(Boolean);
  const links = linksOf(s);
  const socials = socialsOf(s);
  const details = sponsorDetails(s);
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={`${kind.mark}: ${name}`} className="relative z-10 rounded-2xl w-full max-w-3xl max-h-[90vh] shadow-2xl animate-fade-in modal-glass border overflow-hidden flex flex-col">
        {/* Their picture behind the whole window, dimmed as a card's flag is; it stays still as the window scrolls. */}
        {picture && <img src={picture} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none" />}
        {/* The padding inside the scrolling part, as the site's other windows have it, so the title bar holds to the top. */}
        <div className="relative overflow-y-auto">
          <div className="p-6">
            <WindowTitle
              title={
                <span className="inline-flex items-center gap-2">
                  {s.logo && <img src={s.logo} alt="" className="w-7 h-7 rounded object-cover shrink-0 border border-border" />}
                  {name}
                </span>
              }
              note={s.line.trim() || undefined}
            >
              <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
                <X size={18} />
              </button>
            </WindowTitle>

            <div className="flex flex-col gap-5">
              <p className="text-[11px] font-sans text-muted-foreground flex items-center gap-1 flex-wrap">
                <KindIcon size={12} aria-hidden /> {kind.mark}
                {s.place ? ` · ${s.place}` : ""} · shown until {sponsorDate(s.ends)}
              </p>

              {/* Their personal picture on a card beside the mission statement, as asked; the banner's statement where no mission is given. */}
              {(s.portrait || mission || statement || support || details.length > 0) && (
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {s.portrait && <img src={s.portrait} alt={name} className="w-36 h-44 sm:w-44 sm:h-56 rounded-2xl object-cover shrink-0 border border-border shadow-lg" />}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    {details.length > 0 && <p className="text-xs font-semibold font-sans text-foreground/85">{details.join(" · ")}</p>}
                    {mission ? (
                      <>
                        <p className={LABEL}>{kind.mission}</p>
                        <p className="text-xl font-bold font-sans text-foreground leading-snug whitespace-pre-line break-words">{mission}</p>
                      </>
                    ) : (
                      <>
                        {statement && <p className="text-xl font-bold font-sans text-foreground leading-snug break-words">{statement}</p>}
                        {support && <p className="text-sm font-sans text-muted-foreground leading-snug break-words">{support}</p>}
                      </>
                    )}
                  </div>
                </div>
              )}

              {sections.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {sections.map((x, i) => (
                    <section key={i} className="modal-tile rounded-xl p-4 space-y-1.5 min-w-0">
                      {x.heading.trim() && <h3 className="text-sm font-bold font-sans text-foreground">{x.heading}</h3>}
                      {x.text.trim() && <p className="text-sm font-sans text-foreground/90 leading-relaxed whitespace-pre-line break-words">{x.text}</p>}
                    </section>
                  ))}
                </div>
              )}

              {points.length > 0 && (
                <section className="modal-tile rounded-xl p-4">
                  <p className="text-[11px] font-sans text-muted-foreground">{kind.points}</p>
                  <Points points={points} />
                </section>
              )}

              {(links.length > 0 || socials.length > 0 || s.paidFor?.trim()) && (
                <div className="flex items-center gap-x-2 gap-y-2 flex-wrap pt-3 border-t border-border">
                  <Links links={links} />
                  <Socials socials={socials} name={name} />
                  {s.paidFor?.trim() && <span className="ml-auto text-[11px] font-sans text-muted-foreground">{s.paidFor}</span>}
                </div>
              )}
              <p className="text-[10px] font-sans text-muted-foreground">
                Written by the advertiser, not by CommonSphere. Shown {sponsorDate(s.starts)} to {sponsorDate(s.ends)}, then taken down.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Up to three banners in one place, taking turns, as asked; only those whose days have come and not yet passed are
 * shown. Each stays a while, then the next comes. A pointer over them, a keyboard inside them, the pause switch or a
 * reader who has asked for less motion holds them still. The dots under them choose one. They are stacked in one
 * space, so the place keeps the tallest one's height and nothing under it moves as they turn.
 */
export function SponsorSlot({ sponsors, seconds = 12, className = "" }: { sponsors: Sponsor[]; seconds?: number; className?: string }) {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [still, setStill] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const day = sponsorDay();
  const live = sponsors.filter((s) => isLive(s, day));
  const n = live.length;
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setStill(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (n < 2 || paused || held || still) return;
    const t = window.setInterval(() => setAt((i) => (i + 1) % n), seconds * 1000);
    return () => window.clearInterval(t);
  }, [n, paused, held, still, seconds]);
  if (!n) return null;
  const shown = at % n;
  return (
    <section
      aria-label={n > 1 ? `Sponsored, ${n} taking turns` : "Sponsored"}
      className={`flex flex-col gap-2 ${className}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHeld(false)}
    >
      <div className="grid">
        {live.map((s, i) => (
          <div key={s.id} className={`[grid-area:1/1] min-w-0 transition-opacity duration-500 ${i === shown ? "opacity-100" : "opacity-0 invisible"}`}>
            <SponsorBanner s={s} className="h-full" />
          </div>
        ))}
      </div>
      {n > 1 && (
        <div className="flex items-center justify-center gap-2">
          {!still && (
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              aria-pressed={paused}
              aria-label={paused ? "Let the banners take turns" : "Pause the banners"}
              title={paused ? "Play" : "Pause"}
              className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            >
              {paused ? <Play size={10} weight="fill" /> : <Pause size={10} weight="fill" />}
            </button>
          )}
          {live.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setAt(i)}
              aria-label={`Show ${s.name}`}
              aria-current={i === shown}
              className={`w-2 h-2 rounded-full transition-opacity cursor-pointer ${i === shown ? "bg-foreground" : "bg-muted-foreground opacity-40 hover:opacity-80"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
