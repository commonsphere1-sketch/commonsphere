import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CaretDown, CaretRight, ListBullets, MagnifyingGlass, SealCheck, SquaresFour } from "@phosphor-icons/react";
import { StyledSelect } from "./StyledSelect";
import { ChipRow } from "./ChipRow";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";
import { useStayPut } from "@/lib/stayPut";
import { eventMark } from "../lib/eventMarks";

/**
 * The historic accounts of a country, on the History page (they ended the News page until they were moved, as asked) and
 * on the Worldview page: every event of each kind the news follows - civil unrest, revolutions and coups, wars and conflicts, terrorism, natural disasters
 * and epidemics - past and present, as the records a commercial site may use hold them for the country picked:
 * Wikidata, UCDP's armed conflicts, NOAA's significant earthquakes, tsunamis and eruptions, GDACS's alerts and the
 * site's record of events with the works each account cites (build-event-history.cjs). All are listed together, or one kind at a time, as asked;
 * an event a record holds as part of another - a war's battles, the counties' accounts of an outbreak - is listed
 * within it. Each country's list is read when it is first picked.
 *
 * The world and each continent have lists of their own (static/accounts), each event once whatever the number of its
 * countries. Each date is held to a second record where one has it (build-event-checks.cjs), and the account says which.
 * The place is the one the page is on, and picking another here takes the page to it. Shown as cards or as a list, as asked.
 */
type Ev = {
  /** Its kind, by its place in EVENT_KINDS. */ c: number;
  /** Its record's class, by its place in the file's kinds. */ k: number;
  t: string;
  /** When, at the precision the record gives. */ w?: string;
  /** The year it is sorted by. */ y?: number;
  /** Where. */ p?: string;
  /** Deaths, as the record gives them. */ d?: string;
  /** The record's description. */ s?: string;
  /** The account of the site's record of events. */ x?: string;
  /** The event it is part of. */ o?: string;
  /** Set where the country took part in it rather than its being fought there. */ f?: 1;
  /** Its sources, Wikipedia last. */ l?: [string, string][];
  /** Set where its other sources are pages its record or article cites, each of them on the event. */ m?: 1;
  /** The event it is listed within, by its place in the file. */ u?: number;
  /** The other records whose dates agree, a letter for each (BORNE). */ v?: string;
  /** What another record gives instead. */ r?: string;
  /** In a region's list: the countries it is told in. */ g?: string[];
  /** In a region's list: how many accounts are listed within it, in its country's. */ i?: number;
};
type File = { kinds: string[]; events: Ev[] };

const FILES = import.meta.glob<File>("../data/eventHistory/*.json", { import: "default" });
const files = new Map<string, Promise<File>>();
const loadCountry = (code: string) => {
  if (!files.has(code)) files.set(code, FILES[`../data/eventHistory/${code}.json`]?.() ?? Promise.resolve({ kinds: [], events: [] })); // a country with no file has no accounts
  return files.get(code)!;
};

/* A region's list, a kind at a time: a continent's is one file, the world's is all six, each event once. */
type Kept = Omit<Ev, "c"> & { /** Its item in Wikidata. */ q?: number; /** Its article in Wikipedia, as its address has it. */ a?: string };
const CONTINENTS = [
  ["africa", "Africa"],
  ["asia", "Asia"],
  ["europe", "Europe"],
  ["north-america", "North America"],
  ["south-america", "South America"],
  ["oceania", "Oceania"],
] as const;
const REGION_NAMES = new Map<string, string>([["world", "the world"], ...CONTINENTS]);
const isRegion = (code: string) => REGION_NAMES.has(code);
const continents = new Map<string, Promise<File>>();
const loadContinent = (region: string, kind: string) => {
  const key = `${region}.${kind}`;
  let p = continents.get(key);
  if (!p) {
    p = fetch(`/accounts/${key}.json`).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as { kinds: string[]; events: Kept[] };
      return {
        kinds: j.kinds,
        events: j.events.map(({ q, a, l, ...e }) => ({
          ...e,
          c: 0,
          l: [...(l ?? []), ...(q ? [["Wikidata", `https://www.wikidata.org/wiki/Q${q}`]] : []), ...(a ? [["Wikipedia", `https://en.wikipedia.org/wiki/${a}`]] : [])] as [string, string][],
        })),
      };
    });
    p.catch(() => continents.delete(key));
    continents.set(key, p);
  }
  return p;
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY = new RegExp(`^(?:from |to )?(?:(\\d{1,2}) )?(${MONTHS.join("|")})\\b`);
/** Where an event stands in order of time, as build-event-checks.cjs orders each list. */
const standing = (e: Ev) => {
  if (e.y == null) return -1e12;
  const m = DAY.exec(e.w ?? "");
  return e.y * 500 + (m ? (MONTHS.indexOf(m[2]) + 1) * 31 + Number(m[1] ?? 0) : 0);
};
/* Every kind of a region's events in one list, by date: each keeps its kind, as its place among the tabs. */
const every = new Map<string, Promise<File>>();
const loadEvery = (region: string) => {
  let p = every.get(region);
  if (!p) {
    p = Promise.all(TABS.map((t) => loadRegion(region, t.id))).then((parts) => {
      const kinds = [...new Set(parts.flatMap((f) => f.kinds))];
      const at = new Map(kinds.map((k, i) => [k, i]));
      const events = parts.flatMap((f, c) => f.events.map((e) => [{ ...e, c, k: at.get(f.kinds[e.k])! }, standing(e)] as const));
      return { kinds, events: events.sort((a, b) => b[1] - a[1] || a[0].t.localeCompare(b[0].t)).map(([e]) => e) };
    });
    p.catch(() => every.delete(region));
    every.set(region, p);
  }
  return p;
};
const loadRegion = async (region: string, kind: string): Promise<File> => {
  if (kind === "all") return loadEvery(region);
  if (region !== "world") return loadContinent(region, kind);
  const parts = await Promise.all(CONTINENTS.map(([c]) => loadContinent(c, kind)));
  const kinds = [...new Set(parts.flatMap((p) => p.kinds))].sort();
  const at = new Map(kinds.map((k, i) => [k, i]));
  const once = new Map<string, Ev>();
  for (const p of parts)
    for (const e of p.events) {
      const key = `${e.l?.find((l) => l[0] === "Wikidata")?.[1] ?? `${e.l?.[0]?.[1] ?? ""}|${e.t}|${e.w ?? ""}`}`;
      const had = once.get(key);
      if (had) once.set(key, { ...had, g: [...(had.g ?? []), ...(e.g ?? [])], i: Math.max(had.i ?? 0, e.i ?? 0) || undefined });
      else once.set(key, { ...e, k: at.get(p.kinds[e.k])! });
    }
  const events = [...once.values()].map((e) => [e, standing(e)] as const);
  return { kinds, events: events.sort((a, b) => b[1] - a[1] || a[0].t.localeCompare(b[0].t)).map(([e]) => e) };
};

type Extra = {
  counts: Record<string, number[]>;
  regions: Record<string, [number, number][]>;
  checked: { accounts: number; second: number; official: number; article: number; differs: number; lent: number };
  conflict: Record<string, [number, number][]>;
  ucdp: { label: string; url: string };
  ucdpTo: number;
  sources: { label: string; url: string }[];
  kinds: readonly string[];
};
let loadingExtra: Promise<Extra> | null = null;
const loadExtra = () =>
  (loadingExtra ??= Promise.all([import("../data/newsCountryHistory"), import("../data/newsHistory"), import("../data/eventHistoryIndex"), import("../data/eventRegions")]).then(([h, s, x, r]) => ({
    counts: x.EVENT_COUNTS,
    regions: r.REGION_COUNTS,
    checked: r.CHECKED,
    conflict: h.COUNTRY_CONFLICT,
    ucdp: s.NEWS_HISTORY_SOURCES.ucdp,
    ucdpTo: s.CONFLICT_HISTORY.years[s.CONFLICT_HISTORY.years.length - 1],
    sources: x.EVENT_SOURCES,
    kinds: x.EVENT_KINDS,
  })));

const fmt = (n: number) => n.toLocaleString("en-US");
const COUNTRIES = countriesData.filter((c) => !c.uninhabited).sort((a, b) => a.name.localeCompare(b.name));
const NAMES = new Map(countriesData.map((c) => [c.code, c.name]));
const PLACES = [
  { label: "The world and its continents", options: [{ value: "world", label: "World" }, ...CONTINENTS.map(([value, label]) => ({ value, label }))] },
  { label: "Countries", options: COUNTRIES.map((c) => ({ value: c.code, label: c.name })) },
];
const KNOWN = new Set(PLACES.flatMap((g) => g.options.map((o) => o.value)));
/** The place a page is on, as this section has it: a US state's is the country's list, narrowed to what names the state. */
const placeOf = (key: string | undefined) => {
  const state = key && /^US-/.test(key) ? usStatesData.find((s) => `US-${s.id.toUpperCase()}` === key) : undefined;
  const code = state ? "US" : key && KNOWN.has(key) ? key : undefined;
  return { code, words: state?.name ?? "" };
};
/** A name as it stands in a sentence. */
const inWords = (name: string) => (/^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Seychelles|Comoros|Czech Republic|Dominican Republic|Central African Republic|Democratic Republic|Republic of|Vatican|Marshall |Solomon |Cook |Faroe |Cayman |Falkland |British |US |U\.S\.|Turks )/.test(name) ? `the ${name}` : name);
/** The countries of a region's event, the first few by name. */
const countriesOf = (codes: string[]) => {
  const names = [...new Set(codes)].map((c) => NAMES.get(c) ?? c);
  return names.length <= 4 ? names.join(", ") : `${names.slice(0, 3).join(", ")} and ${fmt(names.length - 3)} more`;
};
/* The records a date can be borne out by, by their letter. */
const BORNE: Record<string, string> = { g: "German National Library", u: "US Geological Survey", n: "NOAA", d: "GDACS", w: "Wikipedia", y: "Wikipedia, for the year" };
const CHECKERS = [
  { label: "German National Library (CC0)", url: "https://www.dnb.de/EN/gnd" },
  { label: "US Geological Survey, earthquake catalogue (public domain)", url: "https://earthquake.usgs.gov/earthquakes/search/" },
  { label: "Library of Congress and the national archives, linked", url: "https://id.loc.gov/" },
];
type View = "cards" | "list";
const VIEW_KEY = "cs-accounts-view";
const viewKept = (): View => {
  try {
    return localStorage.getItem(VIEW_KEY) === "list" ? "list" : "cards";
  } catch {
    return "cards";
  }
};
const PAGE = 40;
/* The span of each kind's chart of events a year: from 1900 to this year. */
const YEARS_FROM = 1900;
const THIS_YEAR = new Date().getFullYear();

type Kind = "unrest" | "revolutions" | "war" | "terror" | "disaster" | "epidemic";
/* The tabs, in the page's order; each kind's words are what its records list. */
const TABS: { id: Kind; title: string; color: string; what: string }[] = [
  { id: "unrest", title: "Civil unrest", color: "#f59e0b", what: "protests, demonstrations, riots, strikes and boycotts" },
  { id: "revolutions", title: "Revolutions and coups", color: "#8b5cf6", what: "revolutions, coups and attempted coups, rebellions and uprisings" },
  { id: "war", title: "Wars and conflicts", color: "#ef4444", what: "wars, armed conflicts, battles, sieges, invasions and air strikes" },
  { id: "terror", title: "Terrorism", color: "#f97316", what: "terrorist attacks" },
  { id: "disaster", title: "Natural disasters", color: "#14b8a6", what: "earthquakes, tsunamis, eruptions, storms, floods, fires, droughts and the alerts issued for them" },
  { id: "epidemic", title: "Epidemics", color: "#0ea5e9", what: "epidemics, pandemics and outbreaks of disease" },
];
/** Every kind together, as asked: the first of the tabs, and the one the section opens on. */
const ALL = { id: "all", title: "All", color: "var(--color-foreground)", what: "events of all six kinds" } as const;
const chip = (on: boolean) =>
  `px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 whitespace-nowrap flex items-center gap-1.5 ${
    on ? "chip-selected" : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
  }`;
const field = "bg-transparent border border-border rounded-full px-3 py-1.5 text-[12px] font-sans text-foreground";
const moreButton = "show-more self-start text-[11px] font-semibold font-sans px-4 py-1.5 rounded-full border border-border text-foreground hover:bg-muted/60 cursor-pointer";

/* Where an event's name leads, as asked: of its own sources, the first that is a page about it - an encyclopedia's article
   on it, then the official record of it, then a page its record cites for it, then its Wikidata item. A source's front page is not
   one, and neither is a work cited for a part of it: those stay among the sources under it. */
const STORIES = [
  /^https?:\/\/(www\.)?britannica\.com\/(event|topic|EBchecked)\//,
  /^https?:\/\/en\.wikipedia\.org\/wiki\/./,
  /^https?:\/\/(www\.)?ngdc\.noaa\.gov\/hazel\/./,
  /^https?:\/\/ucdp\.uu\.se\/conflict\/./,
  /^https?:\/\/(www\.)?gdacs\.org\/report\.aspx\?./,
];
const storyOf = (e: Ev) => {
  for (const page of STORIES) {
    const at = e.l?.find(([, url]) => page.test(url));
    if (at) return at;
  }
  return (e.m && e.l?.find(([, url]) => !wiki(url))) || e.l?.find(([, url]) => /^https?:\/\/(www\.)?wikidata\.org\/wiki\/./.test(url));
};

/** An event's icon on a disc of its kind's colour, as the News page's stories have their subject's. */
function EventIcon({ kind, called, small = false }: { kind: string; called?: string; small?: boolean }) {
  const { icon: Mark, color } = eventMark(kind, called);
  return (
    <span className={`${small ? "w-4 h-4" : "w-5 h-5"} rounded-full inline-flex items-center justify-center shrink-0 text-white`} style={{ background: color }} aria-hidden>
      <Mark size={small ? 10 : 12} weight="fill" />
    </span>
  );
}
/** The flags of the countries a region's event is told in, three at most, before their names. */
const Flags = ({ codes }: { codes: string[] }) => (
  <span className="inline-flex items-center gap-1 mr-1.5 align-[-1px]" aria-hidden>
    {[...new Set(codes)].slice(0, 3).map((c) => (
      <img key={c} src={`https://flagcdn.com/w40/${c.toLowerCase()}.png`} alt="" loading="lazy" decoding="async" className="h-2.5 w-auto rounded-[2px] border border-border" onError={(ev) => (ev.currentTarget.style.display = "none")} />
    ))}
  </span>
);
/** An event's sources in the order they are told in: the official records and reference works, then Wikidata, then Wikipedia. */
const wiki = (url: string) => (/^https?:\/\/(www\.)?wikidata\.org\//.test(url) ? 1 : /^https?:\/\/([a-z-]+\.)?wikipedia\.org\//.test(url) ? 2 : 0);
const sourcesOf = (e: Ev) => [...(e.l ?? [])].sort((a, b) => wiki(a[1]) - wiki(b[1]));

/**
 * One event: its name - a link to its story - and date, what kind it is and where, its deaths, its account, the records
 * that bear its date out or give another, and its sources. As a card, a press anywhere on it opens the story.
 */
function Account({ e, kinds, kind, card = false, within, open, onToggle, onInside, children }: { e: Ev; kinds: string[]; /** The section's name for its kind: "Civil unrest". */ kind: string; card?: boolean; within: number; open: boolean; onToggle: () => void; /** Goes to its country's list, for the accounts within it. */ onInside?: () => void; children?: React.ReactNode }) {
  const where = e.g ? [e.p, countriesOf(e.g)].filter((x, i, l) => x && l.indexOf(x) === i).join(", ") : e.p;
  const called = kinds[e.k] || kind;
  // A card says what it is beside its icon.
  const meta = [!card && called, where, e.o && `part of ${e.o}`].filter(Boolean).join(" · ");
  const sources = sourcesOf(e);
  const story = storyOf(e);
  const title = e.t.charAt(0).toUpperCase() + e.t.slice(1);
  const when = e.w || "date not recorded";
  return (
    <li
      className={
        card
          ? `relative min-w-0 rounded-xl border border-border bg-background/40 p-3 flex flex-col gap-1 transition-colors ${story ? "hover:border-foreground/40" : ""} ${open ? "col-span-full" : ""}`
          : "px-3 py-2 flex flex-col gap-0.5 min-w-0"
      }
    >
      {card && (
        <p className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pb-0.5">
          <span className="inline-flex items-center gap-1.5 min-w-0 rounded-full border border-border pl-0.5 pr-2.5 py-0.5 text-[10px] font-semibold font-sans text-foreground">
            <EventIcon kind={kind} called={called} />
            {called}
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">{when}</span>
        </p>
      )}
      <p className="text-xs font-sans text-foreground flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={`font-semibold min-w-0 ${card ? "text-[13px] leading-snug" : "flex items-center gap-1.5 flex-wrap"}`}>
          {!card && <EventIcon kind={kind} called={called} small />}
          {story ? (
            <a
              href={story[1]}
              target="_blank"
              rel="noopener noreferrer"
              title={`Read about it at ${story[0]}`}
              className={`underline underline-offset-2 decoration-foreground/40 hover:decoration-foreground focus-visible:decoration-foreground transition-colors ${card ? "after:absolute after:inset-0 after:rounded-xl" : ""}`}
            >
              {title}
            </a>
          ) : (
            title
          )}
          {e.f && <span className="ml-2 align-middle text-[9px] font-mono uppercase tracking-wider px-1.5 py-px rounded-full border border-border text-muted-foreground">took part</span>}
        </span>
        {!card && <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">{when}</span>}
      </p>
      {meta && (
        <p className="text-[10px] font-sans text-muted-foreground">
          {e.g && e.g.length > 0 && <Flags codes={e.g} />}
          {meta}
        </p>
      )}
      {e.d && <p className="text-[10px] font-sans text-foreground">Deaths: {e.d}</p>}
      {(e.s || e.x) && (
        <p className={`text-[11px] font-sans text-muted-foreground leading-snug ${card && !open ? "line-clamp-5" : ""}`}>
          {e.x || e.s}
          {e.x && e.s && !e.x.toLowerCase().includes(e.s.toLowerCase()) ? ` (${e.s})` : ""}
        </p>
      )}
      {e.v && (
        <p className="text-[10px] font-sans text-foreground flex items-start gap-1">
          <SealCheck size={11} weight="fill" className="shrink-0 mt-px" aria-hidden />
          <span>Date confirmed by {[...e.v].map((x) => BORNE[x]).filter(Boolean).join(" · ")}</span>
        </p>
      )}
      {e.r && <p className="text-[10px] font-sans text-muted-foreground italic">{e.r}</p>}
      {sources.length > 0 && (
        <p className={`text-[10px] font-sans text-muted-foreground ${card ? "mt-auto pt-1" : ""}`}>
          {sources.map(([label, url], i) => (
            <span key={url + i}>
              {i > 0 && " · "}
              <a href={url} target="_blank" rel="noopener noreferrer" className="relative z-10 underline hover:text-foreground">
                {label}
              </a>
            </span>
          ))}
        </p>
      )}
      {within > 0 &&
        (onInside ? (
          <button type="button" onClick={onInside} className="relative z-10 mt-1 self-start flex items-center gap-1 text-[10px] font-semibold font-sans text-foreground hover:underline cursor-pointer text-left">
            {fmt(within)} {within === 1 ? "account" : "accounts"} within it, in the list for {NAMES.get(e.g?.[0] ?? "") ?? "its country"}
            <ArrowRight size={10} weight="bold" aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={onToggle} aria-expanded={open} className="relative z-10 mt-1 self-start flex items-center gap-1 text-[10px] font-semibold font-sans text-foreground hover:underline cursor-pointer">
            {open ? <CaretDown size={10} weight="bold" /> : <CaretRight size={10} weight="bold" />}
            {fmt(within)} {within === 1 ? "account" : "accounts"} within it
          </button>
        ))}
      {open && <div className="relative z-10">{children}</div>}
    </li>
  );
}

/** The events listed within one, a page at a time. */
function Within({ ids, file, kind }: { ids: number[]; file: File; kind: string }) {
  const [shown, setShown] = useState(PAGE);
  return (
    <div className="mt-1.5 ml-2 pl-2 border-l border-border flex flex-col gap-1.5">
      <ul className="divide-y divide-border">
        {ids.slice(0, shown).map((i) => (
          <Account key={i} e={file.events[i]} kinds={file.kinds} kind={kind} within={0} open={false} onToggle={() => {}} />
        ))}
      </ul>
      {ids.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className={moreButton}>
          Show more · {fmt(shown)} of {fmt(ids.length)} shown
        </button>
      )}
    </div>
  );
}

export function NewsHistory({
  initial,
  onPick,
  stickyTop = 64,
  under,
  id,
}: {
  /** The place the page is on, where it is on one: the world, a continent, a country or a US state. */ initial?: string;
  /** Takes the page to the place picked here. */ onPick?: (place: string) => void;
  /** Where the kinds' bar sticks: under the site's header, as the page's bar of places does. */ stickyTop?: number;
  /** A page's own sticky bar, by a selector, for the kinds' bar to stick under: the Worldview page's bar of sections stays the length of the page. */
  under?: string;
  /** The section's id, for a page's bar of sections to go to. */
  id?: string;
}) {
  // How far down the bar it sticks under reaches, measured, so the two do not lie one on the other.
  const [top, setTop] = useState(stickyTop);
  useEffect(() => {
    const bar = under ? document.querySelector<HTMLElement>(under) : null;
    if (!bar) return setTop(stickyTop);
    const measure = () => setTop(stickyTop + bar.offsetHeight + 8);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    return () => ro.disconnect();
  }, [under, stickyTop]);
  const asked = placeOf(initial);
  const [code, setCode] = useState(asked.code ?? "US");
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (asked.code) setCode(asked.code);
  }, [asked.code]);
  const [kind, setKind] = useState<Kind | "all">("all");
  // What a list opens narrowed to: the event whose own accounts were asked for from a region's list, or the page's US state.
  const [focus, setFocus] = useState<{ at: string; words: string } | null>(null);
  const opening = focus?.at === `${code}.${kind}` ? focus.words : code === asked.code ? asked.words : "";
  const [query, setQuery] = useState(opening);
  const pick = (to: string, words = "") => {
    setFocus(words ? { at: `${to}.${kind}`, words } : null);
    setCode(to);
    onPick?.(to);
  };
  // It stays where it is on the screen while the page above it changes length with the place, whether that is pressed here or above.
  useStayPut(root, `${code}|${initial}`, { start: top + 16, within: "page", tall: true, on: !!onPick });
  const region = isRegion(code);
  // The records are not read until the section is near the screen.
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !root.current) return;
    const io = new IntersectionObserver((seen) => seen.some((x) => x.isIntersecting) && setNear(true), { rootMargin: region ? "200px 0px" : "900px 0px" }); // a region's lists are large, and are left until they are about to be read
    io.observe(root.current);
    return () => io.disconnect();
  }, [near, region]);
  const [view, setView] = useState<View>(viewKept);
  const show = (v: View) => {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* the choice lasts the visit */
    }
  };
  const [confirmed, setConfirmed] = useState(false);
  const [sub, setSub] = useState("all");
  const [oldest, setOldest] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [extra, setExtra] = useState<Extra | null>(null);
  const [file, setFile] = useState<{ of: string; f: File | null } | null>(null);
  const want = region ? `${code}.${kind}` : code;
  useEffect(() => {
    if (!near) return;
    let off = false;
    loadExtra().then((d) => !off && setExtra(d));
    return () => {
      off = true;
    };
  }, [near]);
  useEffect(() => {
    if (!near) return;
    let off = false;
    (region ? loadRegion(code, kind) : loadCountry(code)).then(
      (f) => !off && setFile({ of: want, f }),
      () => !off && setFile({ of: want, f: null }),
    );
    return () => {
      off = true;
    };
  }, [near, region, code, kind, want]);
  // A new place or kind starts from the top, unfiltered but for what it is opened narrowed to.
  useEffect(() => {
    setQuery(opening);
    setSub("all");
    setShown(PAGE);
    setOpen(new Set());
  }, [code, kind, opening]);

  const name = REGION_NAMES.get(code) ?? inWords(NAMES.get(code) ?? code);
  const ready = extra && file && file.of === want ? file.f : undefined;
  const kindIndex = useMemo(() => new Map((extra?.kinds ?? []).map((k, i) => [k, i])), [extra]);

  // Each kind's events: all of them, the top level, and what is listed within each.
  const of = useMemo(() => {
    if (!ready) return null;
    const by = new Map<number, { all: number[]; top: number[]; within: Map<number, number[]> }>();
    ready.events.forEach((e, i) => {
      // A region's file holds the one kind; all of them together are the one list.
      const c = kind === "all" ? -1 : region ? (kindIndex.get(kind) ?? 0) : e.c;
      const g = by.get(c) ?? by.set(c, { all: [], top: [], within: new Map() }).get(c)!;
      g.all.push(i);
      if (e.u == null) g.top.push(i);
      else (g.within.get(e.u) ?? g.within.set(e.u, []).get(e.u)!).push(i);
    });
    return by;
  }, [ready, region, kind, kindIndex]);
  const g = of?.get(kind === "all" ? -1 : (kindIndex.get(kind) ?? -2));
  // From the index, so the kinds can be told before the lists are read.
  const count = (k: Kind) => {
    const at = kindIndex.get(k);
    return at === undefined ? undefined : region ? extra?.regions[code]?.[at]?.[0] : (extra?.counts[code]?.[at] ?? 0);
  };

  const countAll = TABS.reduce<number | undefined>((sum, t) => (sum === undefined || count(t.id) === undefined ? undefined : sum + count(t.id)!), 0);

  const tab = TABS.find((t) => t.id === kind) ?? ALL;
  const title = tab.title;
  // The kind an event is of: the tab's, or its own where all are listed.
  const kindOf = (e: Ev) => (kind !== "all" ? title : ((region ? TABS[e.c] : TABS.find((t) => t.id === extra?.kinds[e.c]))?.title ?? ""));
  const called = kind === "all" ? "events of every kind" : title.toLowerCase();
  // What this kind's records call its events, with how many of each, for the filter.
  const subOptions = useMemo(() => {
    // With every kind listed the tabs are the filter: what the records call them comes to a hundred names and more.
    if (!ready || !g || kind === "all") return [];
    const n = new Map<number, number>();
    for (const i of g.all) n.set(ready.events[i].k, (n.get(ready.events[i].k) ?? 0) + 1);
    return [
      { value: "all", label: `Every kind · ${fmt(g.all.length)}` },
      ...[...n].sort((a, b) => b[1] - a[1]).map(([k, c]) => ({ value: String(k), label: `${ready.kinds[k] || "Not classed"} · ${fmt(c)}`, icon: <EventIcon kind={title} called={ready.kinds[k]} small /> })),
    ];
  }, [ready, g, title, kind]);

  // A search or a filter lists every match, those within others too; otherwise the top level, with what is within each.
  const typed = useDeferredValue(query);
  const list = useMemo(() => {
    if (!ready || !g) return [];
    const q = typed.trim().toLowerCase();
    const flat = q !== "" || sub !== "all" || confirmed;
    let ids = flat
      ? g.all.filter((i) => {
          const e = ready.events[i];
          if (sub !== "all" && String(e.k) !== sub) return false;
          if (confirmed && !e.v) return false;
          return !q || `${e.t} ${e.p ?? ""} ${e.s ?? ""} ${e.x ?? ""} ${e.o ?? ""} ${e.w ?? ""} ${e.g?.map((c) => NAMES.get(c)).join(" ") ?? ""}`.toLowerCase().includes(q);
        })
      : g.top;
    if (oldest) ids = [...ids.filter((i) => ready.events[i].y != null).reverse(), ...ids.filter((i) => ready.events[i].y == null)];
    return ids;
  }, [ready, g, typed, sub, oldest, confirmed]);
  const flat = typed.trim() !== "" || sub !== "all" || confirmed;
  const borne = useMemo(() => (ready && g ? g.all.filter((i) => ready.events[i].v).length : 0), [ready, g]);
  // UCDP's deaths, year by year: a region's are its countries' added up here.
  const deaths = useMemo(() => {
    if (!extra) return undefined;
    if (!region) return extra.conflict[code];
    const by = new Map<number, number>();
    for (const c of countriesData) if (code === "world" || c.continent === REGION_NAMES.get(code)) for (const [y, n] of extra.conflict[c.code] ?? []) by.set(y, (by.get(y) ?? 0) + n);
    return [...by].sort((a, b) => a[0] - b[0]);
  }, [extra, region, code]);
  // The kind's events by the year each began, from 1900, each counted once with those listed within it - worked out here.
  const yearly = useMemo(() => {
    if (!ready || !g) return null;
    const by = new Map<number, number>();
    let before = 0;
    let undated = 0;
    for (const i of g.top) {
      const y = ready.events[i].y;
      if (y == null) undated++;
      else if (y < YEARS_FROM) before++;
      else if (y <= THIS_YEAR) by.set(y, (by.get(y) ?? 0) + 1);
    }
    return { rows: [...by].sort((a, b) => a[0] - b[0]), before, undated };
  }, [ready, g]);
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (!n.delete(i)) n.add(i);
      return n;
    });

  return (
    <section ref={root} id={id} aria-labelledby="historic-accounts-title" className="mt-8 mb-6 scroll-mt-36">
      <div className="flex flex-wrap items-center gap-3 px-1 pb-3">
        <h2 id="historic-accounts-title" className="text-sm font-bold font-sans text-foreground">
          Historic accounts
        </h2>
        <span className="text-[10px] font-sans text-muted-foreground">every event of six kinds, as the records hold them</span>
        <span className="flex-1 h-px bg-border" aria-hidden />
        <StyledSelect
          value={code}
          onValueChange={(v) => pick(v)}
          groups={PLACES}
          ariaLabel="The place whose accounts are shown"
          triggerClassName="chip-selected px-3 py-1.5 rounded-full border font-semibold shadow-sm"
        />
      </div>
      {/* The site's plain card, as asked: the blue wash of the headlines above was taken off it. */}
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-col gap-3 min-w-0">
        {/* The kinds, in a sticky bar of the page's own shape, while this section is in view. */}
        <div className="search-sticky sticky z-20 border border-border/60 rounded-2xl px-3 py-2" style={{ top }}>
          <ChipRow tabs="The kind of event">
            <button type="button" role="tab" aria-selected={kind === "all"} onClick={() => setKind("all")} className={chip(kind === "all")}>
              All
              {countAll !== undefined && <> · {fmt(countAll)}</>}
            </button>
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={t.id === kind} onClick={() => setKind(t.id)} className={chip(t.id === kind)}>
                <EventIcon kind={t.title} small />
                {t.title}
                {count(t.id) !== undefined && <> · {fmt(count(t.id)!)}</>}
              </button>
            ))}
          </ChipRow>
        </div>
        {ready === undefined ? (
          <p className="text-[11px] font-sans text-muted-foreground min-h-[24rem]">Reading the records…</p>
        ) : ready === null ? (
          <p className="text-[11px] font-sans text-muted-foreground">The records could not be read just now. Try again in a moment.</p>
        ) : (
          <div role="tabpanel" aria-label={tab.title} className="flex flex-col gap-2.5 min-w-0">
            <p className="text-[10px] font-sans text-muted-foreground leading-snug">
              The {tab.what} the records hold for {name}: {fmt(g?.all.length ?? 0)}
              {g && g.all.length > g.top.length ? `, ${fmt(g.all.length - g.top.length)} of them listed within the events they are part of` : ""}
              {region ? ", each told once however many countries it was in; those a country lists within another event are in its own list" : ""}.
              {borne > 0 && ` A second record confirms the date of ${fmt(borne)}.`}
            </p>
            {kind === "war" && extra && (deaths?.length ? (
              <>
                <p className="-mb-1.5 text-[10px] font-sans text-muted-foreground">
                  Deaths in armed conflict in {name} each year from 1989{region ? ", its countries' figures added up here" : ""}.
                </p>
                <YearColumns
                  rows={deaths}
                  from={1989}
                  to={extra.ucdpTo}
                  color={tab.color}
                  label={`Deaths in armed conflict in ${name}`}
                  words={(total, peak, last) => `${fmt(total)} in all, worked out here · the most ${fmt(peak[1])} in ${peak[0]} · ${fmt(last)} in ${extra.ucdpTo}`}
                />
                <p className="text-[10px] font-sans text-muted-foreground">
                  <a href={extra.ucdp.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                    {extra.ucdp.label}
                  </a>
                </p>
              </>
            ) : (
              <p className="text-[11px] font-sans text-muted-foreground">UCDP records no deaths in armed conflict in {name} since 1989.</p>
            ))}
            {kind !== "war" && yearly && yearly.rows.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-sans text-muted-foreground">
                  How many of these the records list for {name} each year from {YEARS_FROM}, by the year each began - a count of the records, not of every event.
                </p>
                <YearColumns
                  rows={yearly.rows}
                  from={YEARS_FROM}
                  to={THIS_YEAR}
                  color={tab.color}
                  label={`The ${called} the records list for ${name} each year`}
                  words={(total, peak, last) =>
                    `${fmt(total)} from ${YEARS_FROM} to ${THIS_YEAR}, counted here · the most ${fmt(peak[1])} in ${peak[0]} · ${fmt(last)} in ${THIS_YEAR}${yearly.before ? ` · ${fmt(yearly.before)} before ${YEARS_FROM}` : ""}${yearly.undated ? ` · ${fmt(yearly.undated)} with no date` : ""}`
                  }
                />
              </div>
            )}
            {g && g.all.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <label className={`flex items-center gap-1.5 ${field}`}>
                    <MagnifyingGlass size={13} className="text-muted-foreground shrink-0" aria-hidden />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setShown(PAGE);
                      }}
                      placeholder="Search these events"
                      aria-label={`Search these events: ${called}, ${name}`}
                      className="bg-transparent w-44 sm:w-56 focus:outline-none placeholder:text-muted-foreground"
                    />
                  </label>
                  {subOptions.length > 2 && (
                    <StyledSelect
                      value={sub}
                      onValueChange={(v) => {
                        setSub(v);
                        setShown(PAGE);
                      }}
                      options={subOptions}
                      ariaLabel="The kind of event, as its record calls it"
                      triggerClassName={`px-3 py-1.5 rounded-full border border-border ${sub !== "all" ? "text-foreground font-semibold" : ""}`}
                    />
                  )}
                  <div className="flex items-center gap-1" role="group" aria-label="The order">
                    <button type="button" aria-pressed={!oldest} onClick={() => setOldest(false)} className={chip(!oldest)}>
                      Newest first
                    </button>
                    <button type="button" aria-pressed={oldest} onClick={() => setOldest(true)} className={chip(oldest)}>
                      Oldest first
                    </button>
                  </div>
                  {borne > 0 && (
                    <button
                      type="button"
                      aria-pressed={confirmed}
                      onClick={() => {
                        setConfirmed((c) => !c);
                        setShown(PAGE);
                      }}
                      title="Only the events whose date a second record confirms"
                      className={chip(confirmed)}
                    >
                      <SealCheck size={12} weight={confirmed ? "fill" : "regular"} aria-hidden />
                      Date confirmed · {fmt(borne)}
                    </button>
                  )}
                  <div role="group" aria-label="How the events are set out" className="ml-auto inline-flex shrink-0 rounded-full border border-border p-0.5">
                    {(
                      [
                        ["cards", "Cards", SquaresFour],
                        ["list", "List", ListBullets],
                      ] as const
                    ).map(([v, label, Icon]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => show(v)}
                        aria-pressed={view === v}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-sans transition-colors cursor-pointer ${view === v ? "chip-selected" : "text-muted-foreground hover:text-foreground"}`}
                      >
                        <Icon size={11} weight={view === v ? "fill" : "regular"} aria-hidden /> {label}
                      </button>
                    ))}
                  </div>
                </div>
                {flat && (
                  <p className="text-[11px] font-sans text-foreground">
                    {fmt(list.length)} of {fmt(g.all.length)} {list.length === 1 ? "matches" : "match"}.
                  </p>
                )}
                {list.length > 0 ? (
                  <ul className={view === "cards" ? "grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3" : "divide-y divide-border rounded-lg border border-border"}>
                    {list.slice(0, shown).map((i) => {
                      const e = ready.events[i];
                      const within = flat ? [] : (g.within.get(i) ?? []);
                      return (
                        <Account
                          key={i}
                          e={e}
                          kinds={ready.kinds}
                          card={view === "cards"}
                          kind={kindOf(e)}
                          within={e.i ?? within.length}
                          open={open.has(i)}
                          onToggle={() => toggle(i)}
                          onInside={e.i && e.g ? () => pick(e.g![0], e.t) : undefined}
                        >
                          <Within ids={within} file={ready} kind={kindOf(e)} />
                        </Account>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-[11px] font-sans text-muted-foreground">Nothing matches.</p>
                )}
                {list.length > shown && (
                  <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className={moreButton}>
                    Show more · {fmt(shown)} of {fmt(list.length)} shown
                  </button>
                )}
              </>
            ) : (
              <p className="text-[11px] font-sans text-muted-foreground">The records hold none for {name}.</p>
            )}
            {extra && (
              <p className="text-[10px] font-sans text-muted-foreground">
                {[...extra.sources, ...CHECKERS].map((s, i) => (
                  <span key={s.url}>
                    {i > 0 && " · "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
                      {s.label}
                    </a>
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </div>
      <p className="mt-2 px-1 text-[10px] font-sans text-muted-foreground leading-snug">
        {extra && `Of the ${fmt(extra.checked.accounts)} accounts in every country's list, a second record confirms the date of ${fmt(extra.checked.second)}: an official one for ${fmt(extra.checked.official)}, the opening of the event's Wikipedia article alone for ${fmt(extra.checked.article)}. Where another record gives another date, ${fmt(extra.checked.differs)} in all, the account says so. `}
        Every event here is one a record holds: Wikidata&#39;s items of each kind, UCDP&#39;s armed conflicts since 1946, NOAA&#39;s significant earthquakes, tsunamis (those it
        grades probable or definite) and volcanic eruptions, GDACS&#39;s orange and red alerts since 2015, and the site&#39;s record of revolutions, protests and conflicts with the
        works each account cites. An event is placed in the present-day country its record names; failing that, the country of the place it names; failing that, the point it
        gives, inside the country&#39;s outline - so an event in a state that no longer exists is listed under the country where it took place, and a war under each country its
        record names as a party, marked &quot;took part&quot;. Dates are given at the precision the record holds them, in the calendar of the time; where a record gives an event
        several dates, only what they agree on is shown. What was only planned, what its record calls hypothetical and what is dated after today are left out. Records the site may not use - the Global Terrorism Database, ACLED, EM-DAT, WHO&#39;s outbreak news - are left out.
        An account&#39;s official records and reference works are listed first, Wikidata and Wikipedia last. {extra && extra.checked.lent > 0 && `Where those two were all it had, up to two pages that its record or its article cites are linked before them, for ${fmt(extra.checked.lent)} accounts: of public bodies, reference works, museums, universities, aid and rights organisations and newsrooms. They are there to read; no date is counted as confirmed by them. `}
        These are the events the records hold, not a census: an event with no record, or none placed in a country, is not here.
      </p>
    </section>
  );
}

/** A figure year by year as slim columns, every year of the span drawn (a year with none as a faint stub), with the peak named. */
function YearColumns({
  rows,
  from,
  to,
  color,
  label,
  words,
}: {
  rows: [number, number][];
  from: number;
  to: number;
  color: string;
  label: string;
  /** The line under the columns, from the total, the peak [year, value] and the last year's value. */
  words: (total: number, peak: [number, number], last: number) => string;
}) {
  const by = new Map(rows);
  const years = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const top = Math.max(...rows.map(([, v]) => v), 1);
  const peak = rows.reduce((b, r) => (r[1] > b[1] ? r : b));
  const total = rows.reduce((s, [, v]) => s + v, 0);
  return (
    <div>
      <div className="flex items-end gap-px h-16" role="img" aria-label={`${label}, ${from} to ${to}: the most ${fmt(peak[1])} in ${peak[0]}.`}>
        {years.map((y) => {
          const v = by.get(y) ?? 0;
          return (
            <span
              key={y}
              className="flex-1 rounded-t-sm min-w-0"
              title={`${y}: ${fmt(v)}`}
              style={{
                height: `${v ? Math.max(4, (v / top) * 100) : 2}%`,
                background: v ? `linear-gradient(0deg, color-mix(in srgb, ${color} 35%, transparent), ${color})` : "color-mix(in srgb, currentColor 7%, transparent)",
              }}
            />
          );
        })}
      </div>
      <p className="mt-1 flex justify-between text-[10px] font-mono text-muted-foreground">
        <span>{from}</span>
        <span>{to}</span>
      </p>
      <p className="text-[11px] font-sans text-foreground">{words(total, peak, by.get(to) ?? 0)}</p>
    </div>
  );
}
