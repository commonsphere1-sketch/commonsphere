/**
 * Advertise, a tab of the Membership page beside Edu / Students, as asked. Here a candidate, a nonprofit or an outreach
 * initiative makes a banner and books it for a run of weeks. A banner stands in the place it is booked for: the
 * Dashboard, a country's window or a US state's window. A state's or country's banner also shows on the Dashboard of
 * readers who have saved that place or open its window most. Up to three take turns in a place.
 *
 * The tab first shows three example banners taking turns. It then shows which places' banners this reader's own
 * Dashboard would draw on. Under that is the maker: each field changes the banner above it as it is typed. The fields
 * are:
 * - the kind and the place;
 * - the first day and the number of weeks, which set the last day, after which it comes down;
 * - a name and a short line;
 * - a picture behind it, a logo and a personal picture;
 * - a glow;
 * - one large statement, a supporting one, up to four key points, and three links;
 * - their social accounts, as asked: as many as they need, each added from one box (its network chosen, its address
 *   typed) and shown as its icon;
 * - the window the banner opens: a mission statement, four sections, and a picture behind it;
 * - what each kind needs, as asked (FORM):
 *   - a candidate: the office, a party if they give one, and election day, by which the banner comes down; the "Paid for
 *     by" line, the committee's number, and a promise that no foreign national paid for it;
 *   - a nonprofit: its registration number, checked before approval and not shown;
 *   - an outreach initiative: who runs it, where it takes place, and its days if it has set ones; the banner comes down
 *     after the last.
 * Each kind has its own wording too: a candidate's key points are its priorities, a nonprofit's say how to help, and an
 * initiative's how to take part. What is still missing is listed beside the button.
 *
 * Nothing is sent from here yet. Pictures are shown from the reader's own device. Booking and payment are not open.
 */
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { X } from "@phosphor-icons/react";
import { StyledSelect } from "../components/StyledSelect";
import {
  SponsorBanner,
  SponsorSlot,
  SponsorWindow,
  SPONSOR_COLOURS,
  SPONSOR_KIND,
  SPONSOR_LIMITS,
  SPONSOR_SOCIALS,
  dayPlus,
  socialUrl,
  sponsorDate,
  sponsorDay,
  sponsorUrl,
  type Sponsor,
  type SponsorKind,
  type SponsorSocial,
} from "../components/SponsorBanner";
import { DatePick } from "../components/DatePick";
import { useReaderPlaces } from "../lib/sponsorPlaces";
import { countriesData } from "../data/countriesData";
import { usStatesData } from "../data/statesData";

const LABEL = "text-[9px] font-mono uppercase tracking-widest text-muted-foreground";
const INPUT =
  "w-full modal-tile border border-border/60 rounded-lg px-3 py-2 text-sm font-sans text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-secondary/50";
const CHIP = "px-4 py-1.5 rounded-full text-xs font-semibold font-sans border transition-all cursor-pointer";
const FILE = `${INPUT} file:mr-3 file:rounded-full file:border-0 file:px-3 file:py-1 file:text-xs file:font-semibold file:bg-muted file:text-foreground`;

/** A plain pattern for an example's picture, drawn here: the examples use no one's real picture. */
const pattern = (a: string, b: string, shape: "stripes" | "rings" | "waves") => {
  const body =
    shape === "stripes"
      ? `<rect width="400" height="160" fill="${a}"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 48 - 160} 160 L${i * 48} 0 L${i * 48 + 22} 0 L${i * 48 - 138} 160Z" fill="${b}"/>`).join("")}`
      : shape === "rings"
        ? `<rect width="400" height="160" fill="${a}"/>${[60, 200, 340].map((x) => `<circle cx="${x}" cy="80" r="70" fill="none" stroke="${b}" stroke-width="14"/>`).join("")}`
        : `<rect width="400" height="160" fill="${a}"/>${[30, 70, 110, 150].map((y) => `<path d="M0 ${y} Q100 ${y - 30} 200 ${y} T400 ${y}" fill="none" stroke="${b}" stroke-width="12"/>`).join("")}`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice">${body}</svg>`)}`;
};
/** A plain figure for an example's personal picture: a head and shoulders, not anyone's likeness. */
const figure = (bg: string, ink: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100"><rect width="80" height="100" fill="${bg}"/><circle cx="40" cy="38" r="17" fill="${ink}"/><path d="M8 100 C10 72 26 62 40 62 C54 62 70 72 72 100Z" fill="${ink}"/></svg>`)}`;

/** The examples are shown for four weeks from today, as a booking would be. */
const TODAY = sponsorDay();
const FOUR_WEEKS = dayPlus(TODAY, 27);

/**
 * Three examples, one of each kind. Their names say they are examples, and their links go to example.com, the address
 * kept for examples. Their social icons go to each network's front page, not to anyone's account.
 */
const EXAMPLES: Sponsor[] = [
  {
    id: "ex-candidate",
    kind: "candidate",
    at: "s:md",
    starts: TODAY,
    ends: FOUR_WEEKS,
    name: "Jordan Example",
    line: "For State Senate · an example",
    place: "Maryland",
    image: pattern("#1e3a8a", "#b91c1c", "stripes"),
    portrait: figure("#1e293b", "#94a3b8"),
    party: "Example Party",
    colour: "#013ba6",
    statement: "The candidate's main statement, large: what they stand for, in a line.",
    support: "A supporting statement in smaller type under it: why they are running, what they have done, or what they mean to do, in a sentence or two of their own.",
    points: ["A first priority", "A second priority", "A third, up to four in all"],
    links: [
      { label: "Campaign site", url: "https://example.com/" },
      { label: "Volunteer", url: "https://example.com/volunteer" },
      { label: "Where to vote", url: "https://example.com/vote" },
    ],
    socials: [
      { net: "x", url: "https://x.com/" },
      { net: "instagram", url: "https://www.instagram.com/" },
      { net: "facebook", url: "https://www.facebook.com/" },
      { net: "youtube", url: "https://www.youtube.com/" },
    ],
    paidFor: "Paid for by Friends of Jordan Example, Sam Sample, Treasurer (an example line)",
    mission: "The candidate's platform, shown large at the head of its window beside their picture: what they mean to do in office, and for whom, in a few sentences of their own.",
    sections: [
      { heading: "About the candidate", text: "A section the campaign heads and writes itself: who the candidate is, and what they have done." },
      { heading: "Plans", text: "Another: what they would do first, and how. Each section holds up to 800 letters, and a line break where they put one." },
      { heading: "Endorsements", text: "Another: who supports them, in the campaign's own words." },
      { heading: "Get involved", text: "And another: events, volunteering, or how to reach the campaign." },
    ],
    windowImage: pattern("#172554", "#7f1d1d", "rings"),
  },
  {
    id: "ex-nonprofit",
    kind: "nonprofit",
    at: "c:CA",
    starts: TODAY,
    ends: FOUR_WEEKS,
    name: "Example Food Network",
    line: "Nonprofit · an example",
    place: "Canada",
    image: pattern("#065f46", "#34d399", "rings"),
    portrait: figure("#064e3b", "#6ee7b7"),
    colour: "#10b981",
    statement: "What the organisation does, in one line of its own.",
    support: "Where it works and who it serves, in smaller type: the towns, provinces or regions, and how long it has been there.",
    points: ["What a gift pays for", "Where to volunteer", "How to pass the word on"],
    links: [
      { label: "Donate", url: "https://example.com/donate" },
      { label: "Our reports", url: "https://example.com/reports" },
    ],
    socials: [
      { net: "facebook", url: "https://www.facebook.com/" },
      { net: "linkedin", url: "https://www.linkedin.com/" },
    ],
    mission: "The organisation's mission statement, in its own words: what it exists to do.",
    sections: [
      { heading: "Our work", text: "What it does day to day, and where." },
      { heading: "Where gifts go", text: "How it spends what it is given, as it reports it." },
    ],
  },
  {
    id: "ex-outreach",
    kind: "outreach",
    at: "dash",
    starts: TODAY,
    ends: FOUR_WEEKS,
    name: "Example Reading Drive",
    line: "Outreach · an example",
    place: "",
    image: pattern("#78350f", "#f59e0b", "waves"),
    colour: "#d97706",
    runBy: "Example Library Friends",
    eventFrom: dayPlus(TODAY, 7),
    eventTo: FOUR_WEEKS,
    venue: "Example Town Library",
    statement: "What the initiative is, and who it is for.",
    support: "What it does and why, in smaller type under it. Its days, its place and who runs it are shown above.",
    points: ["How to sign up", "What to bring", "Who can join"],
    links: [{ label: "Sign up", url: "https://example.com/sign-up" }],
    mission: "",
    sections: [{ heading: "What happens", text: "With nothing written under About the initiative, the window opens on the banner's own statement instead." }],
  },
];

/**
 * What each kind is asked for and how its fields are worded, as asked: set up for the need of each. A candidate is asked
 * for the office and the election; a nonprofit for its registration and how to help; an outreach initiative for who runs
 * it, where, when, and how to take part.
 */
const FORM: Record<
  SponsorKind,
  { intro: string; name: [string, string]; line: [string, string]; statement: string; support: string; points: string[]; links: string[]; mission: string; sections: string[]; portrait: string; facts: string }
> = {
  candidate: {
    intro:
      'For a person standing for office in the United States. The banner shows the office, their party if they give one, and election day, and comes down after election day. It is marked as a paid political advertisement and carries their "Paid for by" line.',
    name: ["The candidate's name", "As it will be on the ballot"],
    line: ["The office sought, beside the name", "For State Senate, District 12"],
    statement: "What you stand for, in a line",
    support: "Why you are running, and what you have done",
    points: ["A priority", "Another", "", "Up to four"],
    links: ["Campaign site", "Donate", "Volunteer"],
    mission: "What you mean to do in office, and for whom",
    sections: ["About the candidate", "Record", "Plans", "Endorsements"],
    portrait: "A photograph of the candidate. Upright pictures fit best.",
    facts: "The candidate and the election",
  },
  nonprofit: {
    intro:
      "For a charity or a nonprofit organisation. The banner is marked as sponsored, its key points say how readers can help, and its window opens on the organisation's mission. Its registration is checked before it is approved.",
    name: ["The organisation's name", "As it is registered"],
    line: ["What it is, beside the name", "Food bank · Toronto"],
    statement: "What the organisation does, in a line",
    support: "Where it works, and whom it serves",
    points: ["What a gift pays for", "Where to volunteer", "", "Up to four"],
    links: ["Website", "Donate", "Volunteer"],
    mission: "What the organisation exists to do, and for whom",
    sections: ["Our work", "Where gifts go", "Results", "Get involved"],
    portrait: "A photograph of your team or your work. Upright pictures fit best.",
    facts: "The organisation",
  },
  outreach: {
    intro:
      "For a drive, a campaign or an event that reaches out to people. The banner shows who runs it, where it takes place and its days, and its key points say how to take part. If it has a last day, the banner comes down after it.",
    name: ["The initiative's name", "Spring Reading Drive"],
    line: ["What it is, beside the name", "Reading drive · Baltimore"],
    statement: "What the initiative is, and who it is for",
    support: "What it does, and why",
    points: ["How to sign up", "What to bring", "", "Up to four"],
    links: ["Sign up", "Details", "Contact"],
    mission: "What the initiative sets out to do, and for whom",
    sections: ["What happens", "Who can take part", "Schedule", "Contact"],
    portrait: "A photograph of the organisers or the work. Upright pictures fit best.",
    facts: "The initiative",
  },
};

/** The days from one day to another (YYYY-MM-DD). */
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/** Where a banner can stand. A candidate's stands only in the United States' window or a state's (US elections only, at first). */
const DASHBOARD = "dash";
const placeLabel = (where: string): string =>
  where === DASHBOARD
    ? ""
    : where.startsWith("c:")
      ? (countriesData.find((c) => c.code === where.slice(2))?.name ?? "")
      : (usStatesData.find((s) => s.id === where.slice(2))?.name ?? "");

/** A picture chosen from the reader's device, shown from there and not sent anywhere. */
function usePicture() {
  const [url, setUrl] = useState<string | undefined>();
  const [problem, setProblem] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const choose = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setProblem("A PNG, JPEG or WebP picture.");
    if (f.size > 2 * 1024 * 1024) return setProblem("Up to 2 MB.");
    setProblem("");
    setUrl(URL.createObjectURL(f));
  };
  return { url, problem, choose, clear: () => setUrl(undefined) };
}

function Count({ n, max }: { n: number; max: number }) {
  return (
    <span className={`text-[10px] font-mono ${n > max * 0.9 ? "text-foreground" : "text-muted-foreground"}`}>
      {n}/{max}
    </span>
  );
}

function Field({ label, n, max, children, hint }: { label: string; n?: number; max?: number; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block min-w-0">
      <span className="flex items-baseline justify-between gap-2 text-xs text-muted-foreground font-sans mb-1">
        {label}
        {max !== undefined && <Count n={n ?? 0} max={max} />}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-muted-foreground font-sans mt-1">{hint}</span>}
    </label>
  );
}

/** A picture field: choose one from the device, or remove the one chosen. */
function PictureField({ label, hint, pic }: { label: string; hint: string; pic: ReturnType<typeof usePicture> }) {
  return (
    <Field label={label} hint={pic.problem || hint}>
      <span className="flex flex-col gap-1.5">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pic.choose} className={FILE} />
        {pic.url && (
          <button type="button" onClick={pic.clear} className="self-start text-xs font-sans text-muted-foreground hover:text-foreground underline cursor-pointer">
            Remove
          </button>
        )}
      </span>
    </Field>
  );
}

/** The reader's own places, whose banners their Dashboard would show beside its own: those saved, then those opened most. */
function YourPlaces() {
  const places = useReaderPlaces();
  return (
    <section className="modal-tile rounded-2xl p-5 space-y-2" aria-labelledby="ad-yours">
      <p id="ad-yours" className={LABEL}>
        On your Dashboard
      </p>
      <p className="text-xs font-sans text-muted-foreground">
        A state's or a country's banners show in its window, and on the Dashboard of readers who have saved it or open its window most. These are yours. The
        count of windows you open is kept in this browser only and is not sent anywhere; the choice of banners is made here, on your device.
      </p>
      {places.length ? (
        <div className="flex flex-wrap gap-1.5">
          {places.map((p) => (
            <span key={p.tag} className="text-xs font-sans px-2.5 py-1 rounded-full border border-border text-foreground bg-background/40">
              {placeLabel(p.tag) || p.tag}
              <span className="text-muted-foreground">
                {" · "}
                {p.saved ? "saved" : `opened ${p.opened} time${p.opened === 1 ? "" : "s"}`}
              </span>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs font-sans text-foreground">None yet: save a state or a country, or open its window, and its banners will show on your Dashboard too.</p>
      )}
    </section>
  );
}

export function AdvertiseBody() {
  const [kind, setKind] = useState<SponsorKind>("candidate");
  const [where, setWhere] = useState("s:md");
  const [starts, setStarts] = useState(TODAY);
  const [weeks, setWeeks] = useState(1);
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [colour, setColour] = useState<string>(SPONSOR_COLOURS[0]);
  const [statement, setStatement] = useState("");
  const [support, setSupport] = useState("");
  const [points, setPoints] = useState<string[]>(() => Array.from({ length: SPONSOR_LIMITS.points }, () => ""));
  const [links, setLinks] = useState(() => Array.from({ length: SPONSOR_LIMITS.links }, () => ({ label: "", url: "" })));
  // Their social accounts, as asked: as many as they need, each added from one box - its network chosen, its address typed.
  const [socials, setSocials] = useState<{ net: SponsorSocial; url: string }[]>([]);
  const [socialNet, setSocialNet] = useState<SponsorSocial>("x");
  const [socialDraft, setSocialDraft] = useState("");
  const [socialProblem, setSocialProblem] = useState("");
  const addSocial = () => {
    const href = socialUrl(socialNet, socialDraft);
    if (!href) return setSocialProblem(`For ${SPONSOR_SOCIALS[socialNet].label}, an address on ${SPONSOR_SOCIALS[socialNet].hosts.join(" or ")}, starting https://`);
    if (socials.some((x) => x.url === href)) return setSocialProblem("That account is on the banner already.");
    setSocials((all) => [...all, { net: socialNet, url: href }]);
    setSocialDraft("");
    setSocialProblem("");
  };
  const [paidFor, setPaidFor] = useState("");
  const [committee, setCommittee] = useState("");
  // What each kind needs, as asked: a candidate's party and election day and the promise about foreign money; a
  // nonprofit's registration; an initiative's organiser, place and days.
  const [party, setParty] = useState("");
  const [electionDay, setElectionDay] = useState("");
  const [noForeignMoney, setNoForeignMoney] = useState(false);
  const [registration, setRegistration] = useState("");
  const [runBy, setRunBy] = useState("");
  const [venue, setVenue] = useState("");
  const [eventFrom, setEventFrom] = useState("");
  const [eventTo, setEventTo] = useState("");
  const [mission, setMission] = useState("");
  const [sections, setSections] = useState(() => Array.from({ length: SPONSOR_LIMITS.sections }, () => ({ heading: "", text: "" })));
  const [windowOpen, setWindowOpen] = useState(false);
  const openWindow = useCallback(() => setWindowOpen(true), []);
  const closeWindow = useCallback(() => setWindowOpen(false), []);
  const picture = usePicture();
  const logo = usePicture();
  const portrait = usePicture();
  const windowPicture = usePicture();

  const countries = useMemo(() => [...countriesData].sort((a, b) => a.name.localeCompare(b.name)), []);
  const states = useMemo(() => [...usStatesData].sort((a, b) => a.name.localeCompare(b.name)), []);
  // A candidate's banner stands only in the United States' window or a state's: moving to Candidate from anywhere else moves the place to the United States.
  useEffect(() => {
    if (kind === "candidate" && !(where === "c:US" || where.startsWith("s:"))) setWhere("c:US");
  }, [kind, where]);

  // Its last day, set by its first and the weeks booked: it comes down after it, by itself. A candidate's comes down after
  // election day, and an initiative's after its own last day, if that comes sooner; the weeks run no further than that.
  const form = FORM[kind];
  const lastEventDay = eventTo || eventFrom;
  const cap = kind === "candidate" ? electionDay : kind === "outreach" ? lastEventDay : "";
  const capOk = !cap || cap >= starts;
  const maxWeeks = cap && capOk ? Math.min(SPONSOR_LIMITS.weeks, Math.ceil((daysBetween(starts, cap) + 1) / 7)) : SPONSOR_LIMITS.weeks;
  const booked = Math.min(weeks, maxWeeks);
  const fullRun = dayPlus(starts, booked * 7 - 1);
  const cut = Boolean(cap && capOk && cap < fullRun);
  const ends = cut ? cap : fullRun;
  const draft: Sponsor = {
    id: "draft",
    kind,
    at: where,
    starts,
    ends,
    name,
    line,
    place: placeLabel(where),
    image: picture.url,
    logo: logo.url,
    portrait: portrait.url,
    colour,
    statement,
    support,
    points,
    links,
    socials,
    paidFor: kind === "candidate" ? paidFor : undefined,
    party: kind === "candidate" ? party : undefined,
    electionDay: kind === "candidate" ? electionDay || undefined : undefined,
    runBy: kind === "outreach" ? runBy : undefined,
    venue: kind === "outreach" ? venue : undefined,
    eventFrom: kind === "outreach" ? eventFrom || undefined : undefined,
    eventTo: kind === "outreach" ? lastEventDay || undefined : undefined,
    mission,
    sections,
    windowImage: windowPicture.url,
  };
  const badLinks = links.filter((l) => l.url.trim() && !sponsorUrl(l.url)).length;
  // What is still missing before it could be booked, as each kind needs.
  const needed = [
    !name.trim() && "a name",
    !statement.trim() && "a statement",
    kind === "candidate" && !line.trim() && "the office sought",
    kind === "candidate" && !electionDay && "election day",
    kind === "candidate" && !paidFor.trim() && 'the "Paid for by" line',
    kind === "candidate" && !committee.trim() && "the committee's number",
    kind === "candidate" && !noForeignMoney && "the promise about foreign money",
    kind === "nonprofit" && !registration.trim() && "the registration number",
    kind === "outreach" && !runBy.trim() && "who runs it",
    kind === "outreach" && !venue.trim() && "where it takes place",
    !capOk && (kind === "candidate" ? "a first day on or before election day" : "a first day on or before the initiative's last"),
    badLinks > 0 && "a full address for each link",
    socialDraft.trim() !== "" && "a press of Add for the social account typed",
  ].filter((x): x is string => Boolean(x));

  return (
    <div className="space-y-8">
      <section className="space-y-3" aria-labelledby="ad-examples">
        <p id="ad-examples" className={LABEL}>
          Up to three banners in a place, taking turns · these three are examples, not real advertisers · press one to open its window
        </p>
        <SponsorSlot sponsors={EXAMPLES} />
        <p className="text-xs font-sans text-muted-foreground">
          A banner stands on the Dashboard, under The World, or in a country's or a US state's window, from its first day to its last, and then comes down by
          itself. Each is read and approved before it shows, and is marked as an advertisement; a candidate's is marked as a paid political advertisement and
          carries their "Paid for by" line.
        </p>
      </section>

      <YourPlaces />

      <section className="modal-tile rounded-2xl p-5 space-y-6" aria-labelledby="ad-make">
        <h2 id="ad-make" className="text-lg font-bold font-sans text-foreground">
          Make your banner
        </h2>

        <div className="space-y-2">
          <p className={LABEL}>As it will look · press it to open its window</p>
          <SponsorBanner s={draft} onOpen={openWindow} />
        </div>
        {windowOpen && <SponsorWindow s={draft} onClose={closeWindow} />}

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-sans">Who it is for</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Who the banner is for">
              {(Object.keys(SPONSOR_KIND) as SponsorKind[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  aria-pressed={kind === k}
                  className={`${CHIP} ${kind === k ? "chip-selected shadow-sm" : "border-border text-muted-foreground hover:text-foreground bg-card"}`}
                >
                  {SPONSOR_KIND[k].label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground font-sans leading-snug">{form.intro}</p>
          </div>
          <Field
            label="Where it shows"
            hint={`${kind === "candidate" ? "A candidate's banner: the United States' window or a state's. " : ""}${where === DASHBOARD ? "" : "Also on the Dashboard of readers who save this place or open it most."}`}
          >
            {/* In the site's glass, as asked, not the browser's own list: the states and the countries each under their heading. */}
            <StyledSelect
              variant="field"
              value={where}
              onValueChange={setWhere}
              options={kind !== "candidate" ? [{ value: DASHBOARD, label: "The Dashboard, under The World" }] : []}
              groups={[
                { label: "US states", options: states.map((s) => ({ value: `s:${s.id}`, label: s.name })) },
                {
                  label: "Countries",
                  options: countries.filter((c) => kind !== "candidate" || c.code === "US").map((c) => ({ value: `c:${c.code}`, label: c.name })),
                },
              ]}
              ariaLabel="Where the banner shows"
              triggerClassName={INPUT}
            />
          </Field>

          {/* Its days, as asked: a first day and the weeks booked set its last, after which it comes down by itself. */}
          {/* The day is chosen from a month in the site's glass, as asked, not from the browser's own picker. */}
          <Field label="First day">
            <DatePick value={starts} onChange={setStarts} today={TODAY} min={TODAY} ariaLabel="The banner's first day" className={INPUT} />
          </Field>
          <Field
            label={`Weeks, up to ${maxWeeks}`}
            hint={`Shown ${sponsorDate(starts)} to ${sponsorDate(ends)}, the day as it is in Maryland${cut ? (kind === "candidate" ? ", cut short by election day" : ", cut short by the initiative's last day") : ""}; it comes down by itself after that.`}
          >
            <input
              type="number"
              min={1}
              max={maxWeeks}
              value={booked}
              onChange={(e) => setWeeks(Math.min(maxWeeks, Math.max(1, Number(e.target.value) || 1)))}
              className={`${INPUT} font-mono`}
            />
          </Field>

          <Field label={form.name[0]} n={name.length} max={SPONSOR_LIMITS.name}>
            <input value={name} maxLength={SPONSOR_LIMITS.name} onChange={(e) => setName(e.target.value)} placeholder={form.name[1]} className={INPUT} />
          </Field>
          <Field label={form.line[0]} n={line.length} max={SPONSOR_LIMITS.line}>
            <input value={line} maxLength={SPONSOR_LIMITS.line} onChange={(e) => setLine(e.target.value)} placeholder={form.line[1]} className={INPUT} />
          </Field>
        </div>

        {/* What each kind needs, as asked: set up for the need of each. */}
        <div className="space-y-3">
          <p className={LABEL}>{form.facts}</p>
          {kind === "candidate" && (
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Party, if you wish to show one" n={party.length} max={SPONSOR_LIMITS.party} hint="Shown beside the statement, as you write it. Leave it empty to show none.">
                <input value={party} maxLength={SPONSOR_LIMITS.party} onChange={(e) => setParty(e.target.value)} className={INPUT} />
              </Field>
              <Field label="Election day" hint="Shown on the banner. The banner is shown up to election day and comes down after it.">
                <DatePick value={electionDay} onChange={setElectionDay} today={TODAY} min={TODAY} placeholder="Choose election day" ariaLabel="Election day" className={INPUT} />
              </Field>
              <Field label='"Paid for by" line, exactly as the law asks of you' n={paidFor.length} max={SPONSOR_LIMITS.paidFor} hint="Shown on the banner word for word. Federal and state rules say what it must hold.">
                <input value={paidFor} maxLength={SPONSOR_LIMITS.paidFor} onChange={(e) => setPaidFor(e.target.value)} placeholder="Paid for by …" className={INPUT} />
              </Field>
              <Field label="Committee number (FEC or state board)" hint="Checked before the banner is approved; not shown on it.">
                <input value={committee} onChange={(e) => setCommittee(e.target.value)} className={INPUT} />
              </Field>
              <label className="md:col-span-2 flex items-start gap-2.5 cursor-pointer">
                <input type="checkbox" checked={noForeignMoney} onChange={(e) => setNoForeignMoney(e.target.checked)} className="mt-0.5 w-4 h-4 shrink-0 accent-current cursor-pointer" />
                <span className="text-xs font-sans text-foreground leading-snug">
                  No foreign national has paid for this banner, or for any part of it.
                  <span className="block text-[11px] text-muted-foreground">Federal law bars foreign money from US elections, federal, state and local (52 U.S.C. 30121).</span>
                </span>
              </label>
            </div>
          )}
          {kind === "nonprofit" && (
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Registration number" hint="An EIN in the United States, or the charity's number where it is registered. Checked before the banner is approved; not shown on it.">
                <input value={registration} onChange={(e) => setRegistration(e.target.value)} className={INPUT} />
              </Field>
            </div>
          )}
          {kind === "outreach" && (
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Who runs it" n={runBy.length} max={SPONSOR_LIMITS.runBy} hint={'Shown on the banner as "Run by …".'}>
                <input value={runBy} maxLength={SPONSOR_LIMITS.runBy} onChange={(e) => setRunBy(e.target.value)} placeholder="The group, school or organisation behind it" className={INPUT} />
              </Field>
              <Field label="Where it takes place" n={venue.length} max={SPONSOR_LIMITS.venue}>
                <input value={venue} maxLength={SPONSOR_LIMITS.venue} onChange={(e) => setVenue(e.target.value)} placeholder="A place and a town, or Online" className={INPUT} />
              </Field>
              <Field label="Its first day" hint="Leave both days empty if it has no set days.">
                <DatePick
                  value={eventFrom}
                  onChange={(d) => {
                    setEventFrom(d);
                    if (eventTo && eventTo < d) setEventTo("");
                  }}
                  onClear={() => {
                    setEventFrom("");
                    setEventTo("");
                  }}
                  today={TODAY}
                  placeholder="No set days"
                  ariaLabel="The initiative's first day"
                  className={INPUT}
                />
              </Field>
              <Field label="Its last day" hint="Leave it empty for a single day. The banner comes down after it.">
                <DatePick
                  value={eventTo}
                  onChange={setEventTo}
                  onClear={() => setEventTo("")}
                  today={TODAY}
                  min={eventFrom > TODAY ? eventFrom : TODAY}
                  placeholder={eventFrom ? "The same day" : "No set days"}
                  ariaLabel="The initiative's last day"
                  className={INPUT}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <PictureField label="Picture, behind the banner" hint="PNG, JPEG or WebP, up to 2 MB. Wide pictures fit best." pic={picture} />
          <PictureField label="Personal picture, on its own card" hint={`On the banner and in its window. ${form.portrait}`} pic={portrait} />
          <PictureField label="Logo, beside the name" hint="A square picture shows best." pic={logo} />
        </div>

        <div className="space-y-2">
          <p className="text-xs text-muted-foreground font-sans">Its glow, when pointed at</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="The banner's glow">
            {SPONSOR_COLOURS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColour(c)}
                aria-pressed={colour === c}
                aria-label={`Glow ${c}`}
                className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${colour === c ? "border-foreground scale-110" : "border-transparent"}`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>

        {/* One large statement, a supporting one in smaller type, and the key points as bullets, as asked. */}
        <div className="space-y-3">
          <p className={LABEL}>In your own words</p>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3 md:col-span-2">
              <Field label="Your statement, shown large" n={statement.length} max={SPONSOR_LIMITS.statement}>
                <textarea
                  value={statement}
                  rows={2}
                  maxLength={SPONSOR_LIMITS.statement}
                  onChange={(e) => setStatement(e.target.value)}
                  placeholder={form.statement}
                  className={`${INPUT} resize-none text-base font-semibold`}
                />
              </Field>
              <Field label="A supporting statement, in smaller type" n={support.length} max={SPONSOR_LIMITS.support}>
                <textarea value={support} rows={4} maxLength={SPONSOR_LIMITS.support} onChange={(e) => setSupport(e.target.value)} placeholder={form.support} className={`${INPUT} resize-none`} />
              </Field>
            </div>
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground font-sans">{SPONSOR_KIND[kind].points}, a bullet each</p>
              {points.map((p, i) => (
                <label key={i} className="flex items-center gap-2">
                  <span aria-hidden className="w-1.5 h-1.5 rounded-full shrink-0 bg-foreground" />
                  <span className="sr-only">
                    {SPONSOR_KIND[kind].points}: bullet {i + 1}
                  </span>
                  <input
                    value={p}
                    maxLength={SPONSOR_LIMITS.point}
                    onChange={(e) => setPoints((all) => all.map((y, j) => (j === i ? e.target.value : y)))}
                    placeholder={form.points[i] ?? ""}
                    className={INPUT}
                  />
                </label>
              ))}
              <p className="text-[11px] text-muted-foreground font-sans">Up to {SPONSOR_LIMITS.point} letters each; an empty one is left off.</p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className={LABEL}>Three links, to your own pages</p>
          <div className="grid gap-4 md:grid-cols-3">
            {links.map((x, i) => (
              <div key={i} className="space-y-2">
                <Field label={`Link ${i + 1}: its name`} n={x.label.length} max={SPONSOR_LIMITS.label}>
                  <input
                    value={x.label}
                    maxLength={SPONSOR_LIMITS.label}
                    onChange={(e) => setLinks((all) => all.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))}
                    placeholder={form.links[i]}
                    className={INPUT}
                  />
                </Field>
                <Field label={`Link ${i + 1}: its address`} hint={x.url.trim() && !sponsorUrl(x.url) ? "A full address, starting https://" : undefined}>
                  <input value={x.url} type="url" inputMode="url" onChange={(e) => setLinks((all) => all.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))} placeholder="https://" className={INPUT} />
                </Field>
              </div>
            ))}
          </div>
        </div>

        {/* Their social accounts, as asked: one box - the network chosen, the address typed - adding as many as they need,
            each shown as its icon on the banner and in its window. */}
        <div className="space-y-3">
          <p className={LABEL}>Your social accounts</p>
          <div className="modal-tile border border-border/60 rounded-lg flex items-center min-w-0 focus-within:ring-2 focus-within:ring-secondary/50">
            <StyledSelect
              value={socialNet}
              onValueChange={(v) => {
                setSocialNet(v as SponsorSocial);
                setSocialProblem("");
              }}
              options={(Object.keys(SPONSOR_SOCIALS) as SponsorSocial[]).map((net) => {
                const NetIcon = SPONSOR_SOCIALS[net].icon;
                return { value: net, label: SPONSOR_SOCIALS[net].label, icon: <NetIcon size={13} aria-hidden /> };
              })}
              ariaLabel="The social network"
              triggerClassName="pl-3 pr-2.5 py-2 text-sm text-foreground border-r border-border/60 rounded-none"
            />
            <input
              value={socialDraft}
              type="url"
              inputMode="url"
              maxLength={SPONSOR_LIMITS.social}
              aria-label={`Your ${SPONSOR_SOCIALS[socialNet].label} address`}
              onChange={(e) => {
                setSocialDraft(e.target.value);
                setSocialProblem("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSocial();
                }
              }}
              placeholder={SPONSOR_SOCIALS[socialNet].placeholder}
              className="flex-1 min-w-0 bg-transparent px-3 py-2 text-sm font-sans text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              type="button"
              onClick={addSocial}
              disabled={!socialDraft.trim()}
              className="m-1 px-3 py-1 rounded-md text-xs font-semibold font-sans border chip-selected cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              Add
            </button>
          </div>
          {socialProblem && <p className="text-[11px] text-foreground font-sans">{socialProblem}</p>}
          {socials.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Your social accounts on the banner">
              {socials.map((x, i) => {
                const { label, icon: NetIcon } = SPONSOR_SOCIALS[x.net];
                const shown = x.url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
                return (
                  <li key={`${i}-${x.url}`} className="inline-flex items-center gap-1.5 text-xs font-sans pl-2.5 pr-1 py-1 rounded-full border border-border text-foreground bg-background/40 min-w-0 max-w-full">
                    <NetIcon size={13} aria-hidden className="shrink-0" />
                    <span className="sr-only">{label}: </span>
                    <span className="truncate">{shown}</span>
                    <button
                      type="button"
                      onClick={() => setSocials((all) => all.filter((_, j) => j !== i))}
                      aria-label={`Remove ${label}, ${shown}`}
                      className="p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer shrink-0"
                    >
                      <X size={11} aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-[11px] text-muted-foreground font-sans">
            Choose the network, give the address of your page on it, and press Add; add as many as you need. Each shows as its icon, on the banner and in its window, in the
            order added.
          </p>
        </div>

        {/* The window the banner opens, as asked: a mission statement, sections of their own, over a picture they choose. */}
        <div className="space-y-3 pt-2 border-t border-border">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className={LABEL}>The window it opens, when pressed</p>
            <button type="button" onClick={openWindow} className="text-xs font-semibold font-sans px-3 py-1 rounded-full border border-border text-foreground hover:bg-muted transition-colors cursor-pointer">
              Open the window as it will look
            </button>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <Field label={`${SPONSOR_KIND[kind].mission}, at the head of the window`} n={mission.length} max={SPONSOR_LIMITS.mission} hint="Beside your personal picture. Left empty, the window opens on the banner's statement.">
                <textarea value={mission} rows={4} maxLength={SPONSOR_LIMITS.mission} onChange={(e) => setMission(e.target.value)} placeholder={form.mission} className={`${INPUT} resize-none text-base font-semibold`} />
              </Field>
            </div>
            <PictureField label="Picture, behind the window" hint="Without one, the banner's picture is used." pic={windowPicture} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {sections.map((x, i) => (
              <div key={i} className="space-y-2">
                <Field label={`Section ${i + 1}: its heading`} n={x.heading.length} max={SPONSOR_LIMITS.heading}>
                  <input
                    value={x.heading}
                    maxLength={SPONSOR_LIMITS.heading}
                    onChange={(e) => setSections((all) => all.map((y, j) => (j === i ? { ...y, heading: e.target.value } : y)))}
                    placeholder={form.sections[i]}
                    className={INPUT}
                  />
                </Field>
                <Field label={`Section ${i + 1}: its text`} n={x.text.length} max={SPONSOR_LIMITS.section}>
                  <textarea value={x.text} rows={4} maxLength={SPONSOR_LIMITS.section} onChange={(e) => setSections((all) => all.map((y, j) => (j === i ? { ...y, text: e.target.value } : y)))} className={`${INPUT} resize-y`} />
                </Field>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground font-sans">
            An empty section is left off. The window also shows your {SPONSOR_KIND[kind].points.toLowerCase()}, links, social accounts, the days it is shown
            {kind === "candidate" ? ', your party and election day, and the "Paid for by" line' : kind === "outreach" ? ", and who runs it, where and when" : ""}.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-border">
          <p className="text-xs font-sans text-muted-foreground pb-2">
            {sponsorDate(starts)} to {sponsorDate(ends)} · price a week: not set yet.
          </p>
          <div className="ml-auto flex flex-col items-end gap-1 max-w-md">
            <button type="button" disabled className="px-5 py-2 rounded-full text-sm font-semibold font-sans border chip-selected opacity-50 cursor-not-allowed">
              Continue to payment
            </button>
            {needed.length > 0 && <span className="text-[11px] font-sans text-foreground text-right">Still needed: {needed.join(", ")}.</span>}
            <span className="text-[11px] font-sans text-muted-foreground">Booking is not open yet.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
