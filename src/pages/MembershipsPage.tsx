import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SiteMark } from "../components/SiteMark";
import { useProfile } from "@/contexts/ProfileContext";
import { useAuth } from "@/contexts/AuthContext";
import { sanitizeText, validateEmail, LIMITS } from "@/lib/security";
import { countriesData } from "@/data/countriesData";
import { usStatesData } from "@/data/statesData";
import { citiesData } from "@/data/citiesData";
import { economiesData } from "@/data/economiesData";
import { ROYAL_FAMILIES } from "@/data/royalFamiliesData";
import { CITY_FIGURES_SOURCE } from "@/data/cityFigures";
import { PLACES_TOTAL } from "@/data/placesIndex";
import { RESOURCES } from "@/data/resourceList";
import { ALLIANCES } from "@/data/alliances";
import { ChartTitle } from "../components/ModalCharts";
import {
  CheckCircle,
  Star,
  GraduationCap,
  ArrowRight,
  EnvelopeSimple,
  Sparkle,
  CreditCard,
  ShieldCheck,
  PencilLine,
  IdentificationBadge,
  UploadSimple,
  Article,
  Warning,
  Seal,
  Globe,
  MapTrifold,
  ChartBar,
  ChartLineUp,
  Buildings,
  Newspaper,
  Flag,
  UserCircle,
  BookOpen,
  Cpu,
  Users,
  FileText,
  MagnifyingGlass,
  Briefcase,
  TreeStructure,
  Scales,
} from "@phosphor-icons/react";
import { figureText } from "../components/FigureText";

// ─── Entitlement Matrix ─────────────────────────────────────────────────────

/**
 * Every count on this page is read from the data files rather than typed, so
 * the offer cannot drift from the site the way "195+ countries" and
 * "300+ cities" once did against an actual 34.
 */
const COUNTS = {
  countries: countriesData.length,
  states: usStatesData.length,
  cities: citiesData.length,
  economies: economiesData.length,
  royals: ROYAL_FAMILIES.length,
  ranked: countriesData.length + usStatesData.length,
  /** The cities the United Nations counts, each with a window; and the towns and villages GeoNames lists. */
  unCities: CITY_FIGURES_SOURCE.cities,
  places: PLACES_TOTAL,
  resources: RESOURCES.length,
  alliances: ALLIANCES.length,
};

type PlanId = "free" | "supporter" | "professional" | "team";

/**
 * Membership tiers.
 *
 * Three rules govern this file, because a pricing page that oversells is worse
 * than one that undersells:
 *
 *   1. A line in `features` is on the site today. Anything else sits in
 *      `roadmap` and is marked "Planned", so nobody pays expecting it now.
 *   2. Counts come from COUNTS, never from memory.
 *   3. A feature is listed under the plan that has it. Nothing is held back by
 *      plan today, so every one is under Free: exports, notes, pins and alerts
 *      stood under the paid plans, as if a reader had to pay for them.
 *
 * Checked against the code on 29 November 2026. On the site: every page; CSV of
 * the countries table, of charts' figures and of a country's political history
 * (the cities' export button was taken off its page); notes with links, images
 * and recordings; pins, follows, the watch list and its alerts on the bell; the
 * calendar; accounts, which keep notes, pins, the watch list and the profile on
 * every device. Not on the site, and marked Planned: billing, advertising,
 * chart PNG export (src/lib/exportImage.ts exists but no page calls it), print
 * stylesheets, the email digest (Settings takes the choice; nothing is sent), an
 * API, citation and bulk export, invoicing, onboarding, team seats, student
 * verification and analyst publishing. The Crime and Climate pages were taken
 * off the site, so no line names them as pages.
 *
 * Annual is ten months for twelve. No badge says which plan is most popular:
 * none has been sold.
 */
const PLANS: {
  id: PlanId;
  name: string;
  price: string;
  period: string;
  priceAnnual: string | null;
  /** The card's light when pointed at, and its ticks: the plan's own colour, the page's ink for Free. */
  color: string;
  desc: string;
  audience: string;
  note: string | null;
  features: string[];
  roadmap: string[];
}[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "for good",
    priceAnnual: null,
    color: "var(--color-foreground)",
    desc: "Everything the site offers today. No card and no account needed.",
    audience: "Anyone · Curious readers · Classroom use",
    // As its operator decided: Free is the plan with ads. None runs yet.
    note: "Ads will run on the Free plan.",
    features: [
      "Every page and every figure, with its source named beside it",
      `Rankings of ${COUNTS.ranked} countries and US states, and up to six compared side by side`,
      "Download as a spreadsheet (CSV): the countries table, the figures of charts, and a country's political history",
      "Follow countries, states, cities, municipalities, leaders, alliances and economies",
      "Notes on any place or page, with links, images and voice recordings",
      "A watch list of countries and states, with an alert on the bell when a figure you watch changes",
      "A calendar of world events, elections and council meetings, with directions where an address is listed",
      "A free account that keeps your notes, pins, watch list and profile on every device",
      "A currency converter and a policy calculator",
      "Light and dark themes",
    ],
    roadmap: [],
  },
  {
    id: "supporter",
    name: "Supporter",
    price: "$10",
    period: "per month",
    priceAnnual: "or $100 a year: two months free",
    color: "#3b82f6",
    desc: "For readers who want to help keep the site open to everyone.",
    audience: "Citizens · Journalists · Teachers · Advocates",
    note: null,
    features: ["Everything in Free", "Helps pay for an open civic dataset"],
    roadmap: [
      "No ads",
      "Any chart as a PNG image",
      "Print-ready pages",
      "An email digest of changes to what you watch",
    ],
  },
  {
    id: "professional",
    name: "Professional",
    price: "$15",
    period: "per month",
    priceAnnual: "or $150 a year: two months free",
    color: "#8b5cf6",
    desc: "For work that gets published, cited or presented.",
    audience: "Researchers · Policy analysts · NGO and consulting staff",
    note: "Planned to be free for students and faculty with an .edu address.",
    features: ["Everything in Supporter"],
    roadmap: [
      "Bulk CSV export across every page at once",
      "Citation export (BibTeX, RIS)",
      "Read-only API for your own tools",
      "Priority refresh when sources publish",
      "Early access to new pages",
    ],
  },
  {
    id: "team",
    name: "Team",
    price: "$20",
    period: "per seat a month",
    priceAnnual: "from $100 a month, for five seats",
    color: "#0ea5e9",
    desc: "For a newsroom, department or research group.",
    audience: "Newsrooms · NGOs · Universities · Public sector",
    note: "Five seats at least.",
    features: ["Everything in Professional, for every seat"],
    roadmap: [
      "One invoice and a named billing contact",
      "An onboarding session for the group",
      "Shared collections and saved comparisons",
      "Admin console with seat management",
      "Single sign-on",
    ],
  },
];

// ─── What the site offers (shown below the plans) ────────────────────────────

/** Every page in the side menu that holds figures, with what is on it, its counts read from the data; each tile opens its page. */
const FEATURE_GRID = [
  { icon: Globe, label: "Worldview", desc: "The world, and any country, state, county or city, picked on a map", to: "/dashboard/worldview", color: "#0ea5e9" },
  { icon: Flag, label: "Countries", desc: `${COUNTS.countries} countries and territories: figures, politics, law and history`, to: "/dashboard/countries", color: "#3b82f6" },
  { icon: Buildings, label: "US States", desc: `All ${COUNTS.states}, with their counties`, to: "/dashboard/states", color: "#b31942" },
  { icon: TreeStructure, label: "Municipalities", desc: "Countries' states, provinces and regions, and US counties", to: "/dashboard/subnations", color: "#14b8a6" },
  { icon: MapTrifold, label: "Cities", desc: `${COUNTS.unCities.toLocaleString("en-US")} cities the UN counts, and ${COUNTS.places.toLocaleString("en-US")} towns and villages`, to: "/dashboard/cities", color: "#f97316" },
  { icon: ChartLineUp, label: "Economies", desc: `${COUNTS.economies} economies, ${COUNTS.resources} commodities and a currency converter`, to: "/dashboard/economies", color: "#22c55e" },
  { icon: UserCircle, label: "World Leaders", desc: `Leaders, ${COUNTS.royals} royal families and ${COUNTS.alliances} alliances, blocs and agencies`, to: "/dashboard/world-leaders", color: "#a855f7" },
  { icon: CheckCircle, label: "Polls & Elections", desc: "Each country's elections, governments and regimes on a timeline", to: "/dashboard/elections", color: "#ef4444" },
  { icon: Scales, label: "Policy", desc: "Policy by area, for countries and US states, and a calculator", to: "/dashboard/policy", color: "#eab308" },
  { icon: ChartBar, label: "Compare", desc: `${COUNTS.ranked} countries and US states, ranked and set side by side`, to: "/dashboard/rankings", color: "#6366f1" },
  { icon: Newspaper, label: "News", desc: "Outlets' headlines, by place, subject and event", to: "/dashboard/news", color: "#2563eb" },
  { icon: MagnifyingGlass, label: "World Maps", desc: "The G7, the Global North and South, ports, resources and more", to: "/dashboard/maps", color: "#059669" },
  { icon: PencilLine, label: "My Notes", desc: "Your notes, with links, images and recordings", to: "/dashboard/notes", color: "#64748b" },
];


// ─── Comparison table rows ────────────────────────────────────────────────────

type FeatureRow = { label: string } & Record<PlanId, boolean | string>;

const PLANNED = "Planned";
const all = (label: string): FeatureRow => ({ label, free: true, supporter: true, professional: true, team: true });
const from = (plan: "supporter" | "professional" | "team", label: string): FeatureRow => ({
  label,
  free: false,
  supporter: plan === "supporter" ? PLANNED : false,
  professional: plan === "team" ? false : PLANNED,
  team: PLANNED,
});

const COMPARISON_ROWS: FeatureRow[] = [
  all(`${COUNTS.countries} countries and territories, ${COUNTS.states} US states, and their divisions, cities and towns`),
  all("Economies, leaders, elections, policy, news and world maps"),
  all("Rankings, and up to six compared side by side"),
  all("The source named beside the figures"),
  all("CSV of the countries table, charts and political history"),
  all("Notes with links, images and voice recordings"),
  all("Follow, pin and watch, with alerts on the bell"),
  all("Calendar, currency converter and policy calculator"),
  all("An account that keeps your work on every device"),
  { label: "Advertising, once it begins", free: "Shown", supporter: "None", professional: "None", team: "None" },
  from("supporter", "Charts as PNG images, and print-ready pages"),
  from("supporter", "Email digest of changes"),
  from("professional", "Bulk export across every page"),
  from("professional", "Citation export (BibTeX, RIS)"),
  from("professional", "Read-only API"),
  from("professional", "Priority refresh and early access"),
  from("team", "Seats, admin console and single sign-on"),
  from("team", "Invoicing and group onboarding"),
];


// ─── EDU perks ────────────────────────────────────────────────────────────────

/** What is open to a student today, as to anyone; and, last, what the plan would add. */
const EDU_PERKS = [
  "Every page and dataset, with no paywall anywhere",
  "The source named beside the figures, ready to cite",
  "CSV of the countries table, of charts' figures and of a country's political history",
  "Notes with links, images and voice recordings, for coursework",
  "An account that keeps your notes, pins and watch list on every device",
  "Planned: everything in Professional, without ads, free for as long as you are enrolled",
];


// ─── Analyst tiers ────────────────────────────────────────────────────────────

const ANALYST_TIERS = [
  {
    name: "Contributor",
    price: "$19",
    period: "per month",
    borderClass: "border-border",
    badge: null,
    btnClass: "bg-muted hover:bg-muted/80 text-foreground",
    accentClass: "text-sky-400",
    features: [
      "Publish up to 5 data reports/month",
      "Verified analyst badge on your profile",
      "Access to state & country data APIs",
      "Standard review queue (48 hrs)",
      "Basic analytics on your published data",
      "Community feed visibility",
    ],
  },
  {
    name: "Analyst",
    price: "$49",
    period: "per month",
    borderClass: "border-sky-500/40 ring-2 ring-sky-500/20",
    badge: "Most Popular",
    btnClass:
      "bg-sky-500 hover:bg-sky-400 text-white shadow-lg shadow-sky-500/20",
    accentClass: "text-sky-400",
    features: [
      "Unlimited data report publishing",
      "Priority review queue (12 hrs)",
      "Featured placement on relevant pages",
      "Full access to all platform datasets",
      "Detailed reader analytics & reach stats",
      "Embed charts directly in published reports",
      "Custom analyst profile page",
      "Email alerts when data is cited",
    ],
  },
  {
    name: "Institution",
    price: "$199",
    period: "per month",
    borderClass: "border-violet-500/40",
    badge: null,
    btnClass:
      "bg-violet-500 hover:bg-violet-400 text-white shadow-lg shadow-violet-500/20",
    accentClass: "text-violet-400",
    features: [
      "Everything in Analyst",
      "Up to 10 analyst seats under one org",
      "Whitelabeled org publisher profile",
      "Bulk data upload tools (CSV / API)",
      "Dedicated editorial review team",
      "Co-branded reports with your org logo",
      "Priority homepage & newsletter placement",
      "SLA — 4 hr review turnaround",
    ],
  },
];

const ANALYST_PROCESS = [
  {
    icon: IdentificationBadge,
    title: "Apply & Verify",
    desc: "Submit credentials. Our editorial team verifies your background within 2 business days.",
  },
  {
    icon: PencilLine,
    title: "Write Your Report",
    desc: "Use our built-in report editor with live chart embeds, citations, and data annotations.",
  },
  {
    icon: ShieldCheck,
    title: "Editorial Review",
    desc: "Every report is reviewed for factual accuracy and methodology before going live.",
  },
  {
    icon: UploadSimple,
    title: "Publish & Reach",
    desc: "Your verified report appears on relevant state, country, and topic data pages sitewide.",
  },
];

/** The site's two buttons: filled in the page's ink, and outlined. */
const PILL_INK = "px-4 py-2 rounded-full text-xs font-semibold font-sans border chip-selected transition-opacity cursor-pointer";
const PILL_LINE =
  "px-4 py-2 rounded-full text-xs font-semibold font-sans border border-border bg-transparent text-foreground hover:bg-muted/60 transition-colors cursor-pointer";

/** "Planned", "Not on sale yet". */
function PlanTag({ children }: { children: React.ReactNode }) {
  return <span className="inline-block align-middle text-[9px] font-mono font-normal uppercase tracking-wide whitespace-nowrap border border-border rounded-full px-1.5 py-px text-muted-foreground">{children}</span>;
}

const priceOf = (id: PlanId) => PLANS.find((p) => p.id === id)!.price;

// ─── Tab definition ───────────────────────────────────────────────────────────

type Tab = "plans" | "compare" | "edu" | "analyst";

// ─── Component ───────────────────────────────────────────────────────────────

export function MembershipsPage() {
  const navigate = useNavigate();

  /* Which plan the reader picked, if any. There is no billing integration,
     so a paid plan cannot be bought here: the button records the choice, says
     so plainly, and takes them to the account form, which does work. */
  const [interest, setInterest] = useState<string | null>(null);

  const noteInterest = (label: string) => {
    try {
      localStorage.setItem("cs-plan-interest", label);
    } catch {
      /* Private windows and full storage both throw; the choice still shows. */
    }
    setInterest(label);
    requestAnimationFrame(() =>
      document
        .getElementById("create-account")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const choosePlan = (id: PlanId) => {
    if (id === "free") {
      navigate("/dashboard");
      return;
    }
    setTab("plans");
    const plan = PLANS.find((p) => p.id === id);
    noteInterest(plan ? plan.name : id);
  };
  const [tab, setTab] = useState<Tab>("plans");
  const showPlan = (id: PlanId) => document.getElementById(`plan-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [eduError, setEduError] = useState("");

  // ── Create-account form ──────────────────────────────────────────────
  const { displayName, email: savedEmail, username, save } = useProfile();
  const { user, isConfigured, openAuth } = useAuth();
  const [accountName, setAccountName] = useState("");
  const [accountUsername, setAccountUsername] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [accountError, setAccountError] = useState("");
  const [accountSaved, setAccountSaved] = useState(false);

  // Seed from anything already saved, once it has loaded from storage.
  React.useEffect(() => {
    if (displayName) setAccountName((v) => v || displayName);
    if (savedEmail) setAccountEmail((v) => v || savedEmail);
    if (username) setAccountUsername((v) => v || username);
  }, [displayName, savedEmail, username]);

  async function handleCreateAccount() {
    const name = sanitizeText(accountName);
    // Usernames are the one field with a shape worth enforcing: it is meant to
    // be a stable handle, so restrict it rather than sanitising silently.
    const handle = accountUsername.trim().replace(/^@/, "");
    const mail = sanitizeText(accountEmail).toLowerCase();

    if (!name) {
      setAccountError("Enter a display name.");
      return;
    }
    if (handle.length < 3) {
      setAccountError("Usernames need at least 3 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9_.]+$/.test(handle)) {
      setAccountError(
        "Usernames can use letters, numbers, underscores and dots only.",
      );
      return;
    }
    const ev = validateEmail(mail);
    if (!ev.ok) {
      setAccountError(ev.message);
      return;
    }
    const saved = await save(name, mail, handle);
    if (!saved.ok) {
      setAccountError(saved.message ?? "Could not save your details.");
      return;
    }
    setAccountName(name);
    setAccountEmail(mail);
    setAccountUsername(handle);
    setAccountError("");
    setAccountSaved(true);
  }

  const handleEduSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.toLowerCase().endsWith(".edu")) {
      setEduError("Please enter a valid .edu email address.");
      return;
    }
    setEduError("");
    setSubmitted(true);
  };

  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "plans", label: "Plans & Pricing", icon: <CreditCard size={14} /> },
    {
      id: "compare",
      label: "Compare Plans",
      icon: <TreeStructure size={14} />,
    },
    {
      id: "analyst",
      label: "Official Analysts",
      icon: <IdentificationBadge size={14} />,
    },
    { id: "edu", label: "Edu / Students", icon: <GraduationCap size={14} /> },
  ];

  const inputCls =
    "w-full bg-background border border-border focus:border-secondary rounded-lg px-4 py-2.5 text-sm text-foreground placeholder-muted-foreground outline-none transition-colors";

  const CellValue = ({ val }: { val: boolean | string }) => {
    if (val === false)
      return (
        <span className="text-muted-foreground/30 text-base font-light">—</span>
      );
    if (val === true)
      return (
        <CheckCircle size={15} weight="fill" className="text-success mx-auto" />
      );
    return <span className="text-xs font-semibold text-foreground">{val}</span>;
  };

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-5xl mx-auto space-y-8">
        {/* The page head every page has: the globe, and the page's name as the side menu gives it. It was a card with a
            Back link, a kicker, a sentence and a list of pages, some of which the site no longer has. */}
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3">
            <SiteMark />
            Membership
          </h1>
        </div>

        {/* ── Tabs ── */}
        <div className="flex items-center gap-2 flex-wrap">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all border ${
                tab === t.id
                  ? "chip-selected shadow-sm"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-muted bg-card"
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════════════
            TAB: Plans & Pricing
        ══════════════════════════════════════════ */}
        {tab === "plans" && (
          <div className="space-y-6">
            {/* Who the plans are for: each tile opens its part of the page, and lights up in its plan's colour when pointed at,
                as every card on the site does, as asked. */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: GraduationCap, label: "Student", sub: "Professional free with .edu, planned", color: "#10b981", go: () => setTab("edu") },
                { icon: MagnifyingGlass, label: "Supporter", sub: `${priceOf("supporter")} a month, not on sale yet`, color: "#3b82f6", go: () => showPlan("supporter") },
                { icon: Briefcase, label: "Professional", sub: `${priceOf("professional")} a month, not on sale yet`, color: "#8b5cf6", go: () => showPlan("professional") },
              ].map(({ icon: Icon, label, sub, color, go }) => (
                <button
                  key={label}
                  type="button"
                  onClick={go}
                  className="cs-glow-card modal-tile rounded-xl p-4 text-center cursor-pointer transition-all duration-200 hover:scale-[1.01]"
                  style={{ "--glow": color } as React.CSSProperties}
                >
                  <Icon size={22} className="mx-auto mb-1.5" style={{ color }} aria-hidden />
                  <span className="block text-sm font-bold font-sans text-foreground">{label}</span>
                  <span className="block text-xs font-sans text-muted-foreground">{figureText(sub)}</span>
                </button>
              ))}
            </div>

            {/* The plans: Free the width of the page, since it holds everything the site offers today; the three not on sale yet
                under it, side by side. Each in the site's glass, and lit in its colour when pointed at, as asked. */}
            <div className="grid md:grid-cols-3 gap-5">
              {PLANS.map((plan) => (
                <section
                  key={plan.id}
                  id={`plan-${plan.id}`}
                  aria-label={`The ${plan.name} plan`}
                  className={`cs-glow-card modal-tile rounded-2xl p-6 flex flex-col scroll-mt-24 transition-all duration-200 hover:scale-[1.005] ${plan.id === "free" ? "md:col-span-3" : ""}`}
                  style={{ "--glow": plan.color } as React.CSSProperties}
                >
                  <div className={plan.id === "free" ? "flex flex-wrap items-end justify-between gap-x-6 gap-y-2" : ""}>
                    <div>
                      <h2 className="text-base font-bold font-sans text-foreground mb-1 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: plan.color }} aria-hidden />
                        {plan.name}
                        {plan.id !== "free" && <PlanTag>Not on sale yet</PlanTag>}
                      </h2>
                      <p className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-bold font-mono text-foreground leading-none">{figureText(plan.price)}</span>
                        <span className="text-xs font-sans text-muted-foreground">{plan.period}</span>
                      </p>
                      {plan.priceAnnual && <p className="text-[11px] font-sans text-muted-foreground mt-1">{figureText(plan.priceAnnual)}</p>}
                    </div>
                    <div className={plan.id === "free" ? "max-w-md" : "mt-2"}>
                      <p className="text-xs font-sans text-foreground leading-snug">{plan.desc}</p>
                      <p className="text-[10px] font-sans text-muted-foreground mt-1">{plan.audience}</p>
                      {plan.note && <p className="text-[10px] font-sans text-muted-foreground mt-1">{plan.note}</p>}
                    </div>
                  </div>
                  <div className="border-t border-border my-4" />
                  <ul className={`flex-1 mb-5 gap-x-8 gap-y-2.5 grid ${plan.id === "free" ? "sm:grid-cols-2" : "content-start"}`}>
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[13px] font-sans text-foreground leading-snug">
                        <CheckCircle size={14} weight="fill" className="shrink-0 mt-0.5" style={{ color: plan.color }} aria-hidden />
                        <span>{f}</span>
                      </li>
                    ))}
                    {/* What is planned is listed and visibly not sold: a hollow marker and a tag, so nobody expects it today. */}
                    {plan.roadmap.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-[13px] font-sans text-muted-foreground leading-snug">
                        <span className="w-3.5 h-3.5 rounded-full border border-current shrink-0 mt-0.5" aria-hidden />
                        <span>
                          {f} <PlanTag>Planned</PlanTag>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => choosePlan(plan.id)} className={`self-start ${plan.id === "free" ? PILL_INK : PILL_LINE}`}>
                    {plan.id === "free" ? "Start browsing" : "Register interest"}
                  </button>
                </section>
              ))}
            </div>

            {/* ── Create an account ──────────────────────────────────────
                Profile details are collected here first; the password is set
                in the sign-in dialog, which sends it straight to Supabase Auth
                and never keeps it in the page or in browser storage. The
                details travel with the sign-up, so the new account starts
                with them. */}
            <div
              id="create-account"
              className="modal-tile rounded-2xl p-5"
            >
              <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                <UserCircle size={15} className="text-foreground" aria-hidden /> Create your
                account
              </h3>
              <p className="text-xs text-muted-foreground mb-4 max-w-lg">
                {user
                  ? `You are signed in as ${user.email}. Change how you appear in Settings.`
                  : isConfigured
                    ? "Choose how you appear on CommonSphere. You set your password in the secure sign-in window on the next step."
                    : "Choose how you appear on CommonSphere. Accounts are not open on this site yet, so these details are kept on this device."}
              </p>
              {interest && (
                <p className="text-xs font-sans text-foreground mb-4 max-w-lg">
                  You chose <span className="font-semibold">{interest}</span>.
                  Billing is not open yet, so nothing has been charged and nothing
                  is held: the choice is saved on this device, and every module is
                  open to you in the meantime.
                </p>
              )}

              {accountSaved ? (
                <div className="rounded-lg border border-success/30 bg-success/5 p-4">
                  <p className="text-sm font-medium text-success mb-1">
                    Details saved
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Saved on this device as{" "}
                    <span className="font-mono text-foreground">
                      @{accountUsername.trim()}
                    </span>
                    . Continue to sign-in to finish creating the account.
                  </p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      onClick={() =>
                        openAuth("signup", {
                          email: accountEmail,
                          displayName: accountName,
                          username: accountUsername.trim().replace(/^@/, ""),
                        })
                      }
                      className={PILL_INK}
                    >
                      Continue to secure sign-in
                    </button>
                    <button
                      onClick={() => setAccountSaved(false)}
                      className={PILL_LINE}
                    >
                      Edit details
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="acct-name"
                        className="block text-[11px] text-muted-foreground mb-1"
                      >
                        Display name
                      </label>
                      <input
                        id="acct-name"
                        value={accountName}
                        maxLength={LIMITS.NAME}
                        onChange={(e) => {
                          setAccountName(e.target.value);
                          setAccountError("");
                        }}
                        placeholder="Ada Lovelace"
                        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="acct-username"
                        className="block text-[11px] text-muted-foreground mb-1"
                      >
                        Username
                      </label>
                      <div className="flex items-center bg-muted border border-border rounded-lg px-3 focus-within:ring-1 focus-within:ring-ring">
                        <span className="text-sm text-muted-foreground select-none">
                          @
                        </span>
                        <input
                          id="acct-username"
                          value={accountUsername}
                          maxLength={30}
                          onChange={(e) => {
                            setAccountUsername(e.target.value);
                            setAccountError("");
                          }}
                          placeholder="alovelace"
                          className="w-full bg-transparent py-2 pl-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="acct-email"
                        className="block text-[11px] text-muted-foreground mb-1"
                      >
                        Email
                      </label>
                      <input
                        id="acct-email"
                        type="email"
                        value={accountEmail}
                        maxLength={LIMITS.EMAIL}
                        onChange={(e) => {
                          setAccountEmail(e.target.value);
                          setAccountError("");
                        }}
                        placeholder="ada@example.org"
                        className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                  </div>

                  {accountError && (
                    <p className="text-xs text-destructive mt-2">
                      {accountError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 mt-4">
                    <button
                      onClick={handleCreateAccount}
                      className={PILL_INK}
                    >
                      Save and continue
                    </button>
                    <p className="text-[10px] text-muted-foreground">
                      Details are kept on this device. No password is collected
                      on this page.
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* What the site offers: every page that holds figures, each tile opening it, lit in its colour when pointed at. */}
            <div className="modal-tile rounded-2xl p-5">
              <ChartTitle className="!mb-3">What the site offers, on every plan</ChartTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {FEATURE_GRID.map(({ icon: Icon, label, desc, to, color }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => navigate(to)}
                    className="cs-glow-card modal-tile rounded-xl p-3 flex items-start gap-3 text-left cursor-pointer transition-all duration-200 hover:scale-[1.01]"
                    style={{ "--glow": color } as React.CSSProperties}
                  >
                    <span className="w-8 h-8 rounded-lg bg-muted/60 flex items-center justify-center shrink-0">
                      <Icon size={15} weight="fill" style={{ color }} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold font-sans text-foreground">{label}</span>
                      <span className="block text-[11px] font-sans text-muted-foreground leading-snug">{desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Where to next */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button type="button" onClick={() => setTab("compare")} className={`${PILL_LINE} inline-flex items-center gap-2`}>
                Compare the plans <ArrowRight size={13} aria-hidden />
              </button>
              <button type="button" onClick={() => setTab("edu")} className={`${PILL_LINE} inline-flex items-center gap-2`}>
                Students and faculty <GraduationCap size={13} aria-hidden />
              </button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB: Compare Plans
        ══════════════════════════════════════════ */}
        {tab === "compare" && (
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Header row */}
            <div className="grid grid-cols-5 bg-muted/40 border-b border-border">
              <div className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Feature
              </div>
              {PLANS.map((p) => (
                <div
                  key={p.id}
                  className="p-4 text-center border-l border-border"
                >
                  <div className="text-sm font-bold font-sans text-foreground inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} aria-hidden />
                    {p.name}
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {p.price}
                    {p.id === "free"
                      ? ""
                      : p.id === "team"
                        ? " / seat"
                        : " / mo"}
                  </div>
                </div>
              ))}
            </div>
            {/* Feature rows */}
            {COMPARISON_ROWS.map((row, i) => (
              <div
                key={row.label}
                className={`grid grid-cols-5 border-b border-border last:border-0 ${i % 2 === 0 ? "" : "bg-muted/20"}`}
              >
                <div className="p-3 px-4 text-xs text-muted-foreground flex items-center">
                  {row.label}
                </div>
                {PLANS.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 flex items-center justify-center border-l border-border"
                  >
                    <CellValue val={row[p.id]} />
                  </div>
                ))}
              </div>
            ))}
            {/* Footer CTA */}
            <div className="grid grid-cols-5 bg-muted/40 border-t border-border">
              <div className="p-4" />
              {PLANS.map((p) => (
                <div
                  key={p.id}
                  className="p-3 border-l border-border flex justify-center"
                >
                  <button
                    onClick={() => choosePlan(p.id)}
                    className={`w-full ${p.id === "free" ? PILL_INK : PILL_LINE} !px-2`}
                  >
                    {p.id === "free" ? "Start browsing" : "Register interest"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB: Official Analysts
        ══════════════════════════════════════════ */}
        {tab === "analyst" && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-xl p-6">
              <div className="inline-flex items-center gap-2 bg-sky-500/10 border border-sky-500/20 rounded-full px-4 py-1.5 text-sky-400 text-xs font-semibold mb-3">
                <Seal size={13} weight="fill" /> Official Analyst Program
              </div>
              <h2 className="text-2xl font-bold font-sans text-foreground mb-2">
                Publish Verified Data & Reports on CommonSphere
              </h2>
              <p className="text-muted-foreground text-sm max-w-2xl">
                Are you a policy researcher, economist, journalist, or academic?
                The Official Analyst programme will let you publish verified
                reports directly on the pages readers are already on — state
                profiles, country dashboards, economy pages, and more.
              </p>
              <div className="mt-4 rounded-lg border border-warning/20 bg-warning/5 px-4 py-3 text-xs text-warning">
                <span className="font-semibold">Not open yet.</span> Publishing,
                review and analyst profiles are still being built, so the tiers
                below describe what is planned and nothing can be bought today.
                Registering interest records it on this device.
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
                {[
                  {
                    icon: Globe,
                    label: "Global Reach",
                    desc: "Your data surfaces on country & state pages",
                  },
                  {
                    icon: MapTrifold,
                    label: "Topic Targeting",
                    desc: "Published on relevant economy, policy & map views",
                  },
                  {
                    icon: ChartLineUp,
                    label: "Live Chart Embeds",
                    desc: "Embed interactive charts in your reports",
                  },
                  {
                    icon: Newspaper,
                    label: "Verified Badge",
                    desc: "Analyst badge displayed on your profile & reports",
                  },
                ].map(({ icon: Icon, label, desc }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-border bg-muted/30 p-4 text-center"
                  >
                    <Icon size={20} className="text-sky-400 mx-auto mb-2" />
                    <div className="text-sm font-semibold text-foreground mb-0.5">
                      {label}
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      {desc}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              {ANALYST_TIERS.map((tier) => (
                <div
                  key={tier.name}
                  className={`relative rounded-xl border p-6 flex flex-col bg-card transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${tier.borderClass}`}
                >
                  {tier.badge && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sky-500 text-white text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1">
                      <Star size={10} weight="fill" /> {tier.badge}
                    </div>
                  )}
                  <div
                    className={`flex items-center gap-2 mb-2 ${tier.accentClass}`}
                  >
                    <IdentificationBadge size={14} weight="fill" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {tier.name}
                    </span>
                  </div>
                  <div className="flex items-end gap-1 mb-1">
                    <span className="text-3xl font-bold font-mono text-foreground">
                      {figureText(tier.price)}
                    </span>
                    <span className="text-muted-foreground text-xs mb-1">
                      /{tier.period}
                    </span>
                  </div>
                  <div className="border-t border-border my-4" />
                  <ul className="space-y-2.5 flex-1 mb-6">
                    {tier.features.map((f) => (
                      <li
                        key={f}
                        className="flex items-start gap-2 text-sm text-muted-foreground"
                      >
                        <CheckCircle
                          size={14}
                          weight="fill"
                          className="text-sky-500 shrink-0 mt-0.5"
                        />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => noteInterest(`Analyst — ${tier.name}`)}
                    className={`w-full py-2.5 rounded-lg font-semibold text-sm transition-all ${tier.btnClass}`}
                  >
                    Register interest
                  </button>
                </div>
              ))}
            </div>

            <div className="bg-card border border-border rounded-xl p-6">
              <h3 className="font-bold text-base text-foreground mb-5 flex items-center gap-2">
                <Article size={16} className="text-sky-400" /> How the Analyst
                Program Works
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {ANALYST_PROCESS.map(({ icon: Icon, title, desc }, i) => (
                  <div key={title} className="flex flex-col items-start gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
                        <span className="text-sky-400 text-xs font-bold">
                          {i + 1}
                        </span>
                      </div>
                      <Icon size={16} className="text-sky-400" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-foreground mb-1">
                        {title}
                      </div>
                      <div className="text-muted-foreground text-xs leading-relaxed">
                        {desc}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-warning/20 bg-warning/5 p-4 flex items-start gap-3">
              <Warning
                size={16}
                weight="fill"
                className="text-warning shrink-0 mt-0.5"
              />
              <div className="text-xs text-warning leading-relaxed">
                <span className="font-semibold">
                  Editorial independence notice:
                </span>{" "}
                All analyst-published reports are clearly labeled as analyst
                contributions and are separate from CommonSphere&#39;s primary
                verified dataset. Paid subscriptions grant publishing access
                only — they do not influence editorial review decisions or data
                sourcing standards.
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            TAB: Edu / Students
        ══════════════════════════════════════════ */}
        {tab === "edu" && (
          <div className="space-y-6">
            {/* Hero banner */}
            <div className="bg-card border border-emerald-500/20 rounded-xl p-6">
              <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-4 py-1.5 text-emerald-400 text-xs font-semibold mb-3">
                <GraduationCap size={13} /> Student Plan — Always Free
              </div>
              <h2 className="text-2xl font-bold font-sans text-foreground mb-2">
                Full Professional access.
                <br />
                Zero cost while enrolled.
              </h2>
              <p className="text-muted-foreground text-sm max-w-2xl mb-5">
                The Student plan gives verified students and faculty complete
                access to every module on CommonSphere — the same tools used by
                policy researchers, analysts, and data teams — at no charge for
                the duration of your enrollment.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  {
                    icon: BookOpen,
                    label: "Research Tools",
                    desc: "Notes with links, images and voice",
                  },
                  {
                    icon: Cpu,
                    label: "Full Modules",
                    desc: "Every dataset, no paywalls",
                  },
                  {
                    icon: FileText,
                    label: "CSV downloads",
                    desc: "The countries table and charts' figures",
                  },
                  {
                    icon: Users,
                    label: "Classroom Use",
                    desc: "Free for students and faculty",
                  },
                ].map(({ icon: Icon, label, desc }) => (
                  <div
                    key={label}
                    className="rounded-xl border border-emerald-500/15 bg-emerald-500/5 p-4 text-center"
                  >
                    <Icon size={18} className="text-emerald-400 mx-auto mb-2" />
                    <div className="text-xs font-semibold text-foreground mb-0.5">
                      {label}
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      {desc}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Perks + form */}
            <div className="grid md:grid-cols-2 gap-6 items-start">
              {/* Left: perks */}
              <div className="bg-card border border-border rounded-xl p-6">
                <h3 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
                  <CheckCircle
                    size={15}
                    weight="fill"
                    className="text-emerald-400"
                  />{" "}
                  What you get free
                </h3>
                <ul className="space-y-3">
                  {EDU_PERKS.map((perk) => (
                    <li
                      key={perk}
                      className="flex items-start gap-2.5 text-sm text-muted-foreground"
                    >
                      <CheckCircle
                        size={15}
                        weight="fill"
                        className="text-emerald-400 shrink-0 mt-0.5"
                      />
                      {perk}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                  <Sparkle size={12} className="text-warning" />
                  Every module is already open without an account — verification
                  is for keeping Pro features free once billing starts.
                </div>
              </div>

              {/* Right: verification form */}
              <div className="rounded-xl border border-border bg-card p-7">
                {submitted ? (
                  <div className="text-center py-4">
                    <CheckCircle
                      size={40}
                      weight="fill"
                      className="text-emerald-400 mx-auto mb-4"
                    />
                    <h3 className="text-xl font-bold mb-2 text-foreground">
                      Noted — verification opens with accounts
                    </h3>
                    <p className="text-muted-foreground text-sm">
                      No email has been sent to{" "}
                      <span className="text-emerald-400 font-mono text-xs">
                        {email}
                      </span>
                      , because student verification is not running yet. It is saved
                      on this device. Nothing is gated in the meantime: every module
                      is already open to you.
                    </p>
                    <button
                      onClick={() => {
                        setSubmitted(false);
                        setEmail("");
                      }}
                      className="mt-6 text-secondary hover:text-secondary/80 text-sm underline"
                    >
                      Use a different email
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 mb-1">
                      <EnvelopeSimple size={18} className="text-emerald-400" />
                      <h3 className="text-base font-semibold text-foreground">
                        Verify your student status
                      </h3>
                    </div>
                    <p className="text-muted-foreground text-xs mb-5">
                      Enter your institutional email address. We&#39;ll send a
                      magic link to verify your enrollment and unlock your free
                      Student plan.
                    </p>
                    <form onSubmit={handleEduSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs text-muted-foreground mb-1.5">
                          Institutional email (.edu)
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            setEduError("");
                          }}
                          placeholder="you@university.edu"
                          className={inputCls}
                        />
                        {eduError && (
                          <p className="text-destructive text-xs mt-1.5">
                            {eduError}
                          </p>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-semibold text-sm transition-all shadow-lg shadow-emerald-600/20"
                      >
                        Register for verification <ArrowRight size={14} />
                      </button>
                    </form>
                    <p className="text-muted-foreground text-[11px] mt-5 text-center">
                      By continuing you agree to our Terms of Service. Verified
                      annually.
                    </p>
                    <div className="border-t border-border mt-5 pt-5 text-center">
                      <p className="text-muted-foreground text-xs">
                        Google and Microsoft sign-in arrive with accounts. Until
                        then there is nothing to sign in to, and nothing is
                        withheld without it.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
