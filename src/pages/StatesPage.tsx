import * as Popover from "@radix-ui/react-popover";
import { SUBNATION_FLAG_COLOR } from "../data/subnationFlagColors";
import { seen } from "../lib/flagColor";
import React, { useState, useEffect, lazy, Suspense } from "react";
import { SLIM_TRACK, slimFill } from "../components/SlimBars";
import { FilterSelect } from "../components/FilterSelect";
import { useLocation, useNavigate } from "react-router-dom";
import { SiteMark } from "../components/SiteMark";
import {
  MapPin,
  Timer,
  UserCircle,
  Gavel,
  MapTrifold,
  Scroll,
  ListBullets,
  Scales,
  Flag,
  Star,
  ArrowsIn,
  ArrowsOut,
  CaretDown,
  X,
  Briefcase,
} from "@phosphor-icons/react";
// Bookmark feature removed
import { STATE_OFFICES, STATE_OFFICES_SOURCES } from "../data/stateOffices";
import { partyInk, samePerson, senateSeatUp, useCalls, type Call } from "../lib/elections2026";
import { figureText } from "../components/FigureText";

/**
 * Who the 2026 elections chose for a seat, under its holder's name: re-elected, or the person elected and when they take
 * it. A call is the news organisations', as Wikipedia records it, kept only where its two records agree.
 */
function ElectedLine({ call, holder, when }: { call: Call; holder: string; when: string }) {
  if (samePerson(call.winner, holder)) return <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-1">Re-elected 3 Nov 2026</p>;
  return (
    <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-1">
      <span aria-hidden className="inline-block w-1.5 h-1.5 rounded-full mr-1 align-middle" style={{ background: partyInk(call.party) }} />
      Elected 3 Nov 2026: <span className="font-semibold text-foreground">{call.winner}</span> ({call.party}) · {when}
    </p>
  );
}
import { civicDay, daysUntil, electionDay, upcomingCivicDates } from "../lib/usCivicDates";
import { usStatesData, type USState } from "../data/statesData";
import { STATE_INDICATORS, STATE_SOURCES, STATE_TAX_SOURCES } from "../data/stateIndicators";
import { STATE_UNIVERSITIES, STATE_UNIVERSITIES_SOURCE } from "../data/stateUniversities";
import { STATE_SCHOOLS, STATE_SCHOOLS_SOURCES } from "../data/stateSchools";
import { UniversityList } from "../components/UniversityList";
import StatePeoplePanel from "../components/StatePeoplePanel";
import { WindowTitle } from "../components/WindowTitle";
import { LocalTime } from "../components/LocalTime";
import { UpcomingStates } from "@/components/UpcomingStates";
import { useLiveData } from "../hooks/useLiveData";
import { SourceLink } from "../components/SourceLink";
import { WindowGroup } from "../components/WindowGroup";
import { ChartNote, ChartTitle, FigureRow, MeasureBars, PartsBar, PartsDonut, rampOf } from "../components/ModalCharts";
import { StateTaxPanel } from "../components/TaxPanel";
import { Figures, COUNTER_FIGURES } from "../components/Figures";
import { FilterBar } from "../components/FilterBar";
import { TONE, CHIP_TEXT } from "@/lib/chipTone";
import { BLUE_HUE } from "@/lib/blueHue";
import { useWatchlist } from "@/contexts/WatchlistContext";
import { HistoryPanel, preloadStory } from "@/components/HistoryPanel";
import { notePlaceOpened } from "@/lib/sponsorPlaces";
import { storyKey } from "@/lib/wikiHistory";
import { usdFromBillions } from "@/lib/money";
import { has } from "@/lib/na";
import { SeeAlso } from "../components/SeeAlso";
import { StateOutline } from "../components/PlaceOutlines";
import { PlaceTopics } from "../components/PlaceTopics";
import { PlaceEvents } from "../components/PlaceEvents";
import { AgainstAverage } from "../components/AgainstAverage";
import { STATE_PEERS, stateAverageRows } from "../lib/placeAverages";
import { GoogleMap } from "../components/GoogleMap";
import { Mark } from "../lib/quiet";

// ─── Housing and commuting, from the American Community Survey ───────────
// These panels used to read STATE_HOUSING and STATE_TRANSPORT, hand-written
// tables (with a DEFAULT_ for any state missing), including an "affordability
// index", mortgage rates and price changes with no source, and a commute split
// that assumed 3% of every state's workers work from home. They now show the
// Census Bureau's ACS 2024 figures (stateIndicators.ts, build-states.cjs).
// Interstate miles, bridge and airport counts and traffic deaths are gone:
// they had no stated source or year.

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-background/40 p-2.5 text-center">
      <p className="text-[10px] text-muted-foreground font-sans mb-0.5 leading-tight">{label}</p>
      <p className="text-base font-bold font-mono text-foreground">{figureText(value)}</p>
      {sub && <p className="text-[9px] text-muted-foreground font-sans mt-0.5">{sub}</p>}
    </div>
  );
}

function HousingPanel({ state }: { state: USState }) {
  const h = STATE_INDICATORS[state.id]?.housing;
  if (!h) return null;
  const renter = Math.round((100 - h.homeOwnershipPct) * 10) / 10;
  return (
    <div className="modal-tile rounded-xl p-4 mt-4 border border-border/50">
      <div className="mb-4">
        <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest">
          Housing
        </h3>
        <p className="text-[10px] text-muted-foreground font-sans mt-0.5">
          American Community Survey, {h.y}
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <MiniStat label="Median home value" value={`$${Math.round(h.medianHomeValue / 1000)}K`} sub="owner-occupied" />
        <MiniStat label="Median gross rent" value={`$${h.medianRent.toLocaleString()}`} sub="per month" />
        <MiniStat label="Vacant homes" value={`${h.vacancyPct}%`} sub="of housing units" />
        <MiniStat label="Rent-burdened" value={`${h.rentBurdenPct}%`} sub="renters paying 30%+ of income" />
      </div>
      <ChartTitle>Occupied homes · % · {h.y}</ChartTitle>
      <PartsBar
        label={`Occupied homes in ${state.name}, ${h.y}`}
        parts={[
          { label: "Owner-occupied", value: h.homeOwnershipPct, text: `${h.homeOwnershipPct}%` },
          { label: "Renter-occupied", value: renter, text: `${renter}%` },
        ]}
      />
      <SourceLink sources={[STATE_SOURCES.acs]} className="mt-3" />
    </div>
  );
}

function TransportationPanel({ state }: { state: USState }) {
  const c = STATE_INDICATORS[state.id]?.commute;
  if (!c) return null;
  const other = Math.max(0, Math.round((100 - c.carTruckVanPct - c.transitPct - c.walkBikePct - c.workFromHomePct) * 10) / 10);
  return (
    <div className="modal-tile rounded-xl p-4 mt-4 border border-border/50">
      <div className="mb-4">
        <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest">
          Commuting
        </h3>
        <p className="text-[10px] text-muted-foreground font-sans mt-0.5">
          Workers 16 and over, American Community Survey, {c.y}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-4">
        <MiniStat label="Mean commute" value={`${c.meanCommuteMin} min`} sub="one way, excluding home workers" />
        <MiniStat label="Households with a vehicle" value={`${c.householdsWithVehiclePct}%`} />
      </div>
      <ChartTitle>How people get to work · % of workers · {c.y}</ChartTitle>
      <PartsBar
        label={`How workers in ${state.name} get to work, ${c.y}`}
        columns={3}
        parts={[
          { label: "Car, truck or van", value: c.carTruckVanPct, text: `${c.carTruckVanPct}%` },
          { label: "Public transit", value: c.transitPct, text: `${c.transitPct}%` },
          { label: "Walk or bike", value: c.walkBikePct, text: `${c.walkBikePct}%` },
          { label: "Work from home", value: c.workFromHomePct, text: `${c.workFromHomePct}%` },
          { label: "Other", value: other, text: `${other}%` },
        ]}
      />
      <SourceLink sources={[STATE_SOURCES.acs]} className="mt-3" />
    </div>
  );
}

// ── Source citation constants ────────────────────────────────────────────
const SRC_BLS = [STATE_SOURCES.bls, STATE_SOURCES.population];
const SRC_BEA = [STATE_SOURCES.bea];
const SRC_CONGRESS = [STATE_SOURCES.congress, STATE_SOURCES.apportionment, STATE_SOURCES.governors];

/** Each Census region's chip, as each continent has its own on the Countries page's cards. */
const REGION_TONE: Record<string, string> = { West: TONE.blue, South: TONE.amber, Northeast: TONE.violet, Midwest: TONE.emerald };

const partyColor = {
  Democrat: TONE.blue,
  Republican: TONE.red,
  Independent: TONE.violet,
};

// ─── The parties' colours, for the vote ─────────────────────────────────────
const VOTER_COLORS = ["#3b82f6", "#ef4444", "#a3a3a3"];
const PARTY_FILL: Record<string, string> = { Democrat: "#3b82f6", Republican: "#ef4444" };
const partyFill = (party: string) => PARTY_FILL[party] ?? "#a3a3a3";

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="modal-tile rounded-lg p-4 flex flex-col gap-1">
      <p className="text-xs text-muted-foreground font-sans">{label}</p>
      <p className="text-xl font-bold font-mono text-foreground">{figureText(value)}</p>
      {sub && <p className="text-xs text-muted-foreground font-sans">{sub}</p>}
    </div>
  );
}

function TaxCard({
  incomeTax,
  salesTax,
  minimumWage,
  averageIncome,
  incomeSub,
  salesSub,
}: {
  incomeTax: number | null | undefined;
  salesTax: number | null | undefined;
  minimumWage: number | null | undefined;
  averageIncome: number | null | undefined;
  /** What the rate is and its year, or the source's note on it. */
  incomeSub: string;
  salesSub: string;
}) {
  const fmtPct = (v: number | null | undefined) =>
    v == null ? "N/A" : v === 0 ? "None" : `${v}%`;
  const fmtWage = (v: number | null | undefined) =>
    v == null ? "N/A" : v <= 7.25 ? `$7.25` : `$${v.toFixed(2)}`;
  const fmtIncome = (v: number | null | undefined) =>
    v == null ? "N/A" : `$${(v / 1000).toFixed(1)}K`;
  return (
    <div className="modal-tile rounded-lg p-4 flex flex-col gap-2 col-span-2 sm:col-span-4">
      <p className="text-xs text-muted-foreground font-sans">Tax &amp; Wages</p>
      <div className="flex flex-wrap items-stretch gap-3">
        <div className="flex-1 min-w-[7.5rem]">
          <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
            Income Tax
          </p>
          <p className="text-xl font-bold font-mono text-foreground">
            {figureText(fmtPct(incomeTax))}
          </p>
          <p className="text-[10px] text-muted-foreground font-sans">
            {incomeSub}
          </p>
        </div>
        <div className="hidden sm:block w-px bg-border shrink-0" />
        <div className="flex-1 min-w-[7.5rem]">
          <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
            State Sales Tax
          </p>
          <p className="text-xl font-bold font-mono text-foreground">
            {figureText(fmtPct(salesTax))}
          </p>
          <p className="text-[10px] text-muted-foreground font-sans">
            {salesSub}
          </p>
        </div>
        <div className="hidden sm:block w-px bg-border shrink-0" />
        <div className="flex-1 min-w-[7.5rem]">
          <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
            Min Wage
          </p>
          <p className="text-xl font-bold font-mono text-foreground">
            {figureText(fmtWage(minimumWage))}
          </p>
          <p className="text-[10px] text-muted-foreground font-sans">
            per hour
          </p>
        </div>
        <div className="hidden sm:block w-px bg-border shrink-0" />
        <div className="flex-1 min-w-[7.5rem]">
          <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
            Avg Income
          </p>
          <p className="text-xl font-bold font-mono text-foreground">
            {figureText(fmtIncome(averageIncome))}
          </p>
          <p className="text-[10px] text-muted-foreground font-sans">
            per capita
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── A state's people, vote, incomes and power: five charts, each drawn once ──
// The window drew four of these twice - a donut and two bar charts above, then
// the same shares again below as bars stretched to twice or three times their
// length so they would fill the track. Each is a whole split into parts that
// sum to 100, so each is one bar with a legend that carries every figure.
function DemographicsCharts({ state }: { state: USState }) {
  const y = state.figureYears ?? {};
  const pct = (v: number) => `${v}%`;
  const tile = "modal-tile rounded-lg p-4";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className={tile}>
        <ChartTitle>Race and Hispanic origin · % of residents · {y.ethnicity}</ChartTitle>
        {/* A ring, as asked: the groups as arcs of one whole, each named with its share beside it. */}
        <PartsDonut label={`The people of ${state.name} by race and Hispanic origin, ${y.ethnicity}`} parts={state.ethnicity.map((e) => ({ label: e.group, value: e.pct, text: pct(e.pct) }))} />
        <ChartNote className="mt-2">Census Bureau estimates. White, Black and Asian are non-Hispanic and of one race; Hispanic is of any race.</ChartNote>
      </div>

      {/* Age Structure, as the window had it: each age group a row with its own bar, youngest first - each in the colour
          the age group has wherever it is drawn (lib/semanticColors), as asked of the country window's. */}
      <div className={tile}>
        <ChartTitle>
          Age Structure · % of residents · {y.ageGroups} · median {state.medianAge} yrs
        </ChartTitle>
        <MeasureBars
          label={`The people of ${state.name} by age, ${y.ageGroups}`}
          rows={state.ageGroups.map((g) => ({ label: g.group, value: g.pct, text: pct(g.pct) }))}
        />
        <div className="mt-2">
          <FigureRow label="Median age" value={`${state.medianAge} years`} sub={`ACS ${y.medianAge}`} />
        </div>
        <ChartNote className="mt-2">Each bar is on the scale of the largest age group.</ChartNote>
      </div>

      <div className={tile}>
        <ChartTitle>Vote for president · % of votes cast · {y.voterShare}</ChartTitle>
        <PartsBar label={`The vote for president in ${state.name}, ${y.voterShare}`} columns={3} parts={state.voterShare.map((v) => ({ label: v.party, value: v.pct, text: pct(v.pct), color: partyFill(v.party) }))} />
      </div>

      {/* Wealth Distribution, as the window had it: the people below, near and above the poverty line, a row and a bar each. */}
      <div className={tile}>
        <ChartTitle>Wealth Distribution · % of people · {y.wealthPoverty}</ChartTitle>
        <MeasureBars
          max={100}
          label={`The people of ${state.name} by household income against the federal poverty line, ${y.wealthPoverty}`}
          rows={state.wealthPoverty.map((w, i) => ({ label: w.label, value: w.pct, text: pct(w.pct), color: rampOf(state.wealthPoverty.length)[i] }))}
        />
        <div className="mt-2">
          <FigureRow label="Median household income" value={`$${state.medianIncome.toLocaleString()}`} sub={`ACS ${y.medianIncome}`} />
        </div>
        <ChartNote className="mt-2">Household income set against the federal poverty line; each bar is on a scale of 0 to 100 per cent of the state's people.</ChartNote>
      </div>

      <div className={`${tile} sm:col-span-2`}>
        <ChartTitle>What its electricity is generated from · % of generation · {y.energyMix}</ChartTitle>
        {/* A ring, as a country's energy is drawn: the sources are parts of one whole, largest first. */}
        <PartsDonut
          label={`Electricity generation in ${state.name} by source`}
          parts={state.energyMix
            .filter((e) => e.pct > 0)
            .sort((a, b) => b.pct - a.pct)
            .map((e) => ({ label: e.source, value: e.pct, text: pct(e.pct) }))}
        />
        <SourceLink sources={[STATE_SOURCES.eia]} className="mt-2" />
      </div>
      <div className="sm:col-span-2">
        <SourceLink
          sources={[STATE_SOURCES.population, STATE_SOURCES.acs, STATE_SOURCES.fec]}
        />
      </div>
    </div>
  );
}

// ─── Per-state image galleries ────────────────────────────────────────────────

// Fallback images by region if state not in map

// ─── Per-state Education Data ────────────────────────────────────────────────
interface StateUniversity {
  name: string;
  rankTag?: string;
  type:
    | "Public"
    | "Private"
    | "Technical"
    | "Research"
    | "Liberal Arts"
    | "HBCU";
}
interface StateEducationData {
  literacyRate: number;
  avgSchoolingYears: number;
  topSchools: StateUniversity[];
  eduNotes?: string;
}

const STATE_EDUCATION: Record<string, StateEducationData> = {
  al: {
    literacyRate: 84,
    avgSchoolingYears: 12.8,
    topSchools: [
      {
        name: "University of Alabama",
        rankTag: "#133 National Univ.",
        type: "Public",
      },
      {
        name: "Auburn University",
        rankTag: "#101 National Univ.",
        type: "Public",
      },
      {
        name: "University of Alabama at Birmingham (UAB)",
        rankTag: "Top Research",
        type: "Research",
      },
      { name: "Alabama A&M University", rankTag: "#1 HBCU Eng.", type: "HBCU" },
    ],
    eduNotes:
      "Ranked #48 nationally. Strong football-university culture. UAB has a top-tier medical school.",
  },
  ak: {
    literacyRate: 92,
    avgSchoolingYears: 13.2,
    topSchools: [
      {
        name: "University of Alaska Fairbanks",
        rankTag: "#Top Arctic Research",
        type: "Research",
      },
      {
        name: "University of Alaska Anchorage",
        rankTag: "#Largest UA Campus",
        type: "Public",
      },
      {
        name: "Alaska Pacific University",
        rankTag: "Top Private AK",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #35 nationally. Small population; strong outdoor and environmental science programs.",
  },
  az: {
    literacyRate: 86,
    avgSchoolingYears: 12.9,
    topSchools: [
      {
        name: "Arizona State University (ASU)",
        rankTag: "#103 National / #1 Innovation",
        type: "Public",
      },
      {
        name: "University of Arizona",
        rankTag: "#117 National Univ.",
        type: "Research",
      },
      {
        name: "Grand Canyon University",
        rankTag: "Largest Christian Univ.",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #39 nationally. ASU is the largest US university by enrollment (~78K students).",
  },
  ar: {
    literacyRate: 84,
    avgSchoolingYears: 12.5,
    topSchools: [
      {
        name: "University of Arkansas",
        rankTag: "#152 National Univ.",
        type: "Public",
      },
      {
        name: "Arkansas Tech University",
        rankTag: "Top Public AR",
        type: "Public",
      },
      {
        name: "Hendrix College",
        rankTag: "#7 Liberal Arts South",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #50 nationally. Known for Walmart-funded Walton Arts programs at U of Arkansas.",
  },
  ca: {
    literacyRate: 93,
    avgSchoolingYears: 13.6,
    topSchools: [
      {
        name: "Stanford University",
        rankTag: "#3 National / #5 World",
        type: "Private",
      },
      {
        name: "Caltech (Pasadena)",
        rankTag: "#9 National / #10 World",
        type: "Technical",
      },
      {
        name: "UC Berkeley",
        rankTag: "#22 National / #12 World (Public)",
        type: "Public",
      },
      { name: "UCLA", rankTag: "#20 National", type: "Public" },
      { name: "USC", rankTag: "#25 National", type: "Research" },
    ],
    eduNotes:
      "Ranked #23 nationally. 9 UC campuses + 23 CSU campuses. Silicon Valley talent pipeline is unmatched globally.",
  },
  co: {
    literacyRate: 93,
    avgSchoolingYears: 13.8,
    topSchools: [
      {
        name: "University of Colorado Boulder (CU)",
        rankTag: "#101 National Univ.",
        type: "Research",
      },
      {
        name: "Colorado State University",
        rankTag: "#174 National Univ.",
        type: "Public",
      },
      {
        name: "Colorado School of Mines",
        rankTag: "#76 National / #1 Engineering CO",
        type: "Technical",
      },
      {
        name: "University of Denver",
        rankTag: "Top Private CO",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #8 nationally. High college-educated workforce; strong outdoor recreation and aerospace industries.",
  },
  ct: {
    literacyRate: 94,
    avgSchoolingYears: 14.2,
    topSchools: [
      {
        name: "Yale University",
        rankTag: "#5 National / Ivy League",
        type: "Private",
      },
      {
        name: "University of Connecticut (UConn)",
        rankTag: "#53 National Public",
        type: "Public",
      },
      {
        name: "Wesleyan University",
        rankTag: "#17 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "Trinity College",
        rankTag: "Top Liberal Arts CT",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #6 nationally. Yale is one of the world's top universities. CT has the 3rd-highest per-capita income in the US.",
  },
  de: {
    literacyRate: 90,
    avgSchoolingYears: 13.2,
    topSchools: [
      {
        name: "University of Delaware",
        rankTag: "#99 National Univ.",
        type: "Research",
      },
      {
        name: "Delaware State University",
        rankTag: "Top HBCU DE",
        type: "HBCU",
      },
      {
        name: "Widener University (DE campus)",
        rankTag: "Top Private DE",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #26 nationally. Small state; UD produces major alumni in business and policy.",
  },
  fl: {
    literacyRate: 88,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "University of Florida (UF Gainesville)",
        rankTag: "#28 National Public",
        type: "Public",
      },
      {
        name: "Florida State University (FSU)",
        rankTag: "#55 National Univ.",
        type: "Public",
      },
      {
        name: "University of Miami",
        rankTag: "#55 National Univ.",
        type: "Private",
      },
      {
        name: "Florida International University (FIU)",
        rankTag: "Top Research FL",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #31 nationally. UF is a top public research university. Strong STEM and legal programs.",
  },
  ga: {
    literacyRate: 88,
    avgSchoolingYears: 13.2,
    topSchools: [
      {
        name: "Georgia Institute of Technology (Georgia Tech)",
        rankTag: "#33 National / Top Engineering",
        type: "Technical",
      },
      {
        name: "Emory University",
        rankTag: "#21 National Univ.",
        type: "Private",
      },
      {
        name: "University of Georgia (UGA)",
        rankTag: "#46 National Public",
        type: "Public",
      },
      { name: "Spelman College", rankTag: "#1 HBCU Women's", type: "HBCU" },
    ],
    eduNotes:
      "Ranked #33 nationally. Georgia Tech is a world-class STEM school; Spelman & Morehouse are premier HBCUs.",
  },
  hi: {
    literacyRate: 94,
    avgSchoolingYears: 13.4,
    topSchools: [
      {
        name: "University of Hawaii at Manoa",
        rankTag: "#182 National Univ.",
        type: "Research",
      },
      {
        name: "Hawaii Pacific University",
        rankTag: "Top Private HI",
        type: "Private",
      },
      {
        name: "Chaminade University",
        rankTag: "Top Catholic HI",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #12 nationally. Strong marine biology, Pacific Rim studies, and indigenous Hawaiian studies programs.",
  },
  id: {
    literacyRate: 91,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "University of Idaho",
        rankTag: "#211 National Univ.",
        type: "Public",
      },
      {
        name: "Boise State University",
        rankTag: "Top Research ID",
        type: "Public",
      },
      {
        name: "Idaho State University",
        rankTag: "Top Pharmacy/Health ID",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #30 nationally. Boise State is expanding rapidly with tech and health programs.",
  },
  il: {
    literacyRate: 91,
    avgSchoolingYears: 13.7,
    topSchools: [
      {
        name: "University of Chicago",
        rankTag: "#12 National / #11 World",
        type: "Private",
      },
      {
        name: "Northwestern University",
        rankTag: "#9 National",
        type: "Private",
      },
      {
        name: "University of Illinois Urbana-Champaign (UIUC)",
        rankTag: "#35 National Public / #1 CS Public",
        type: "Public",
      },
      {
        name: "DePaul University",
        rankTag: "Top Private Chicago",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #25 nationally. U of Chicago economics school shaped modern economics (Chicago School). UIUC CS is elite globally.",
  },
  in: {
    literacyRate: 89,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "Notre Dame (University of Notre Dame)",
        rankTag: "#18 National",
        type: "Private",
      },
      {
        name: "Purdue University",
        rankTag: "#53 National / Top STEM",
        type: "Technical",
      },
      {
        name: "Indiana University Bloomington (IU)",
        rankTag: "#72 National",
        type: "Public",
      },
      {
        name: "Butler University",
        rankTag: "Top Private IN",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #40 nationally. Notre Dame is a top-20 national university. Purdue has produced 25+ astronauts.",
  },
  ia: {
    literacyRate: 93,
    avgSchoolingYears: 13.5,
    topSchools: [
      {
        name: "University of Iowa",
        rankTag: "#89 National Univ.",
        type: "Research",
      },
      {
        name: "Iowa State University",
        rankTag: "#133 National / Top Ag+Eng",
        type: "Technical",
      },
      {
        name: "Grinnell College",
        rankTag: "#17 Liberal Arts",
        type: "Liberal Arts",
      },
      { name: "Drake University", rankTag: "Top Private IA", type: "Private" },
    ],
    eduNotes:
      "Ranked #13 nationally. Iowa City is a UNESCO City of Literature; UI has one of the US's top writing programs.",
  },
  ks: {
    literacyRate: 91,
    avgSchoolingYears: 13.4,
    topSchools: [
      {
        name: "University of Kansas (KU Lawrence)",
        rankTag: "#152 National Univ.",
        type: "Public",
      },
      {
        name: "Kansas State University (K-State)",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "Wichita State University",
        rankTag: "Top Aerospace Engineering KS",
        type: "Technical",
      },
    ],
    eduNotes:
      "Ranked #22 nationally. KU Medical Center is one of the Midwest's top health research campuses.",
  },
  ky: {
    literacyRate: 86,
    avgSchoolingYears: 12.8,
    topSchools: [
      {
        name: "University of Kentucky (UK)",
        rankTag: "#152 National Univ.",
        type: "Research",
      },
      {
        name: "University of Louisville",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "Berea College",
        rankTag: "#1 Service/Tuition-Free Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "Centre College",
        rankTag: "Top Liberal Arts KY",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #44 nationally. Berea College is unique — charges no tuition and requires student work programs.",
  },
  la: {
    literacyRate: 85,
    avgSchoolingYears: 12.7,
    topSchools: [
      {
        name: "Tulane University",
        rankTag: "#44 National Univ.",
        type: "Private",
      },
      {
        name: "Louisiana State University (LSU)",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "Xavier University of Louisiana",
        rankTag: "#1 HBCU Pharmacy",
        type: "HBCU",
      },
      {
        name: "Loyola University New Orleans",
        rankTag: "Top Catholic LA",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #49 nationally. Xavier HBCU sends more Black students to med school than any other US institution.",
  },
  me: {
    literacyRate: 94,
    avgSchoolingYears: 13.6,
    topSchools: [
      {
        name: "Bowdoin College",
        rankTag: "#6 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "Colby College",
        rankTag: "#12 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "Bates College",
        rankTag: "#24 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "University of Maine",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #16 nationally. Maine has a remarkable concentration of elite liberal arts colleges (Bowdoin, Colby, Bates).",
  },
  md: {
    literacyRate: 93,
    avgSchoolingYears: 14.1,
    topSchools: [
      {
        name: "Johns Hopkins University",
        rankTag: "#9 National / #1 Research Output",
        type: "Research",
      },
      {
        name: "University of Maryland, College Park",
        rankTag: "#55 National Public",
        type: "Public",
      },
      {
        name: "United States Naval Academy",
        rankTag: "#1 Service Academy",
        type: "Technical",
      },
      {
        name: "Loyola University Maryland",
        rankTag: "Top Jesuit MD",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #3 nationally. JHU is the US's top research university by federal funding. NIH/NSF proximity in DC corridor creates unmatched research ecosystem.",
  },
  ma: {
    literacyRate: 96,
    avgSchoolingYears: 14.6,
    topSchools: [
      {
        name: "MIT (Massachusetts Institute of Technology)",
        rankTag: "#1 National / #1 World Engineering",
        type: "Technical",
      },
      {
        name: "Harvard University",
        rankTag: "#3 National / #4 World",
        type: "Private",
      },
      { name: "Tufts University", rankTag: "#28 National", type: "Research" },
      { name: "Boston University", rankTag: "#39 National", type: "Research" },
      {
        name: "Amherst College",
        rankTag: "#2 Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #1 nationally. The Boston-Cambridge corridor hosts 52+ universities; MIT and Harvard are global academic titans.",
  },
  mi: {
    literacyRate: 90,
    avgSchoolingYears: 13.3,
    topSchools: [
      {
        name: "University of Michigan (Ann Arbor)",
        rankTag: "#23 National / #30 World",
        type: "Research",
      },
      {
        name: "Michigan State University (MSU)",
        rankTag: "#80 National",
        type: "Public",
      },
      {
        name: "Wayne State University",
        rankTag: "Top Research Detroit",
        type: "Research",
      },
      {
        name: "Kalamazoo College",
        rankTag: "Top Liberal Arts MI",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #27 nationally. U of M is one of the top public research universities in the world with a $17B+ endowment.",
  },
  mn: {
    literacyRate: 93,
    avgSchoolingYears: 13.8,
    topSchools: [
      {
        name: "University of Minnesota Twin Cities",
        rankTag: "#55 National / Top Research",
        type: "Research",
      },
      {
        name: "Carleton College",
        rankTag: "#7 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "Macalester College",
        rankTag: "#24 Liberal Arts",
        type: "Liberal Arts",
      },
      {
        name: "St. Olaf College",
        rankTag: "Top Lutheran Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #4 nationally. Minnesota has outstanding liberal arts colleges. High educational attainment mirrors Scandinavian heritage.",
  },
  ms: {
    literacyRate: 83,
    avgSchoolingYears: 12.5,
    topSchools: [
      {
        name: "University of Mississippi (Ole Miss)",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "Mississippi State University",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      { name: "Tougaloo College", rankTag: "Top HBCU MS", type: "HBCU" },
      {
        name: "Millsaps College",
        rankTag: "Top Liberal Arts MS",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #51 nationally (last). Despite challenges, Ole Miss Law School and MS State engineering are improving.",
  },
  mo: {
    literacyRate: 90,
    avgSchoolingYears: 13.3,
    topSchools: [
      {
        name: "Washington University in St. Louis (WashU)",
        rankTag: "#24 National",
        type: "Private",
      },
      {
        name: "University of Missouri (Mizzou)",
        rankTag: "#133 National Univ.",
        type: "Public",
      },
      {
        name: "Saint Louis University",
        rankTag: "Top Jesuit MO",
        type: "Private",
      },
      {
        name: "Truman State University",
        rankTag: "#1 Public Liberal Arts MO",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #36 nationally. WashU is a top-25 research university; strong in medicine, engineering, and law.",
  },
  mt: {
    literacyRate: 93,
    avgSchoolingYears: 13.2,
    topSchools: [
      {
        name: "University of Montana",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "Montana State University (MSU Bozeman)",
        rankTag: "Top STEM MT",
        type: "Technical",
      },
      {
        name: "Carroll College",
        rankTag: "Top Private Liberal Arts MT",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #29 nationally. MSU Bozeman's engineering and tech programs are growing with Bozeman's tech boom.",
  },
  ne: {
    literacyRate: 92,
    avgSchoolingYears: 13.4,
    topSchools: [
      {
        name: "University of Nebraska-Lincoln (UNL)",
        rankTag: "#152 National Univ.",
        type: "Research",
      },
      {
        name: "Creighton University",
        rankTag: "Top Jesuit NE",
        type: "Private",
      },
      {
        name: "Nebraska Wesleyan University",
        rankTag: "Top Liberal Arts NE",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #18 nationally. Creighton has strong medical and pharmacy schools. Unicameral legislature reflects civic education values.",
  },
  nv: {
    literacyRate: 85,
    avgSchoolingYears: 12.7,
    topSchools: [
      {
        name: "University of Nevada, Las Vegas (UNLV)",
        rankTag: "#276 National Univ.",
        type: "Public",
      },
      {
        name: "University of Nevada, Reno (UNR)",
        rankTag: "#195 National Univ.",
        type: "Research",
      },
      {
        name: "Nevada State University",
        rankTag: "Newest State Univ. NV",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #47 nationally. Hospitality management at UNLV is world-class; higher education investing heavily post-2020.",
  },
  nh: {
    literacyRate: 95,
    avgSchoolingYears: 14.0,
    topSchools: [
      {
        name: "Dartmouth College",
        rankTag: "#12 National / Ivy League",
        type: "Private",
      },
      {
        name: "University of New Hampshire (UNH)",
        rankTag: "#152 National Univ.",
        type: "Public",
      },
      {
        name: "Keene State College",
        rankTag: "Top Public Liberal Arts NH",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #7 nationally. Dartmouth is an Ivy League university and one of the country's premier research institutions.",
  },
  nj: {
    literacyRate: 93,
    avgSchoolingYears: 14.0,
    topSchools: [
      {
        name: "Princeton University",
        rankTag: "#1 National (tie) / Ivy League",
        type: "Private",
      },
      {
        name: "Rutgers University–New Brunswick",
        rankTag: "#52 National Public",
        type: "Research",
      },
      {
        name: "Stevens Institute of Technology",
        rankTag: "Top Engineering NJ",
        type: "Technical",
      },
      {
        name: "Seton Hall University",
        rankTag: "Top Catholic NJ",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #5 nationally. Princeton is the #1 national university. NJ has the highest percentage of college graduates per capita.",
  },
  nm: {
    literacyRate: 83,
    avgSchoolingYears: 12.8,
    topSchools: [
      {
        name: "University of New Mexico (UNM)",
        rankTag: "#195 National Univ.",
        type: "Research",
      },
      {
        name: "New Mexico State University (NMSU)",
        rankTag: "Top Ag+Eng NM",
        type: "Public",
      },
      {
        name: "New Mexico Institute of Mining & Technology (NM Tech)",
        rankTag: "Top STEM NM",
        type: "Technical",
      },
    ],
    eduNotes:
      "Ranked #46 nationally. NM Tech has a strong STEM track; Sandia and Los Alamos national labs nearby.",
  },
  ny: {
    literacyRate: 93,
    avgSchoolingYears: 14.0,
    topSchools: [
      {
        name: "Columbia University",
        rankTag: "#12 National / Ivy League",
        type: "Private",
      },
      {
        name: "Cornell University",
        rankTag: "#15 National / Ivy League",
        type: "Research",
      },
      {
        name: "New York University (NYU)",
        rankTag: "#35 National",
        type: "Research",
      },
      {
        name: "Rensselaer Polytechnic Institute (RPI)",
        rankTag: "Top Engineering NY",
        type: "Technical",
      },
      {
        name: "Vassar College",
        rankTag: "#12 Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #14 nationally. NYC is home to world-class universities. Columbia, Cornell and NYU produce massive global impact.",
  },
  nc: {
    literacyRate: 89,
    avgSchoolingYears: 13.2,
    topSchools: [
      {
        name: "Duke University",
        rankTag: "#7 National / #17 World",
        type: "Private",
      },
      {
        name: "UNC Chapel Hill",
        rankTag: "#28 National Public / Top Law+Med",
        type: "Public",
      },
      {
        name: "Wake Forest University",
        rankTag: "#24 National Univ.",
        type: "Private",
      },
      {
        name: "NC State University",
        rankTag: "Top Engineering NC",
        type: "Technical",
      },
    ],
    eduNotes:
      "Ranked #28 nationally. Research Triangle (Duke, UNC, NC State) is one of the world's top academic clusters.",
  },
  nd: {
    literacyRate: 93,
    avgSchoolingYears: 13.5,
    topSchools: [
      {
        name: "University of North Dakota (UND)",
        rankTag: "#266 National Univ.",
        type: "Public",
      },
      {
        name: "North Dakota State University (NDSU)",
        rankTag: "Top Research ND",
        type: "Research",
      },
      {
        name: "Bismarck State College",
        rankTag: "Top 2-Year ND",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #20 nationally. High graduation rates relative to population. NDSU engineering and pharmacy are strong.",
  },
  oh: {
    literacyRate: 90,
    avgSchoolingYears: 13.3,
    topSchools: [
      {
        name: "Ohio State University (Columbus)",
        rankTag: "#35 National Public / #1 OH",
        type: "Public",
      },
      {
        name: "Case Western Reserve University",
        rankTag: "#53 National",
        type: "Research",
      },
      {
        name: "Oberlin College",
        rankTag: "#2 Liberal Arts + Conservatory",
        type: "Liberal Arts",
      },
      {
        name: "University of Cincinnati",
        rankTag: "#Top Engineering Co-op",
        type: "Technical",
      },
    ],
    eduNotes:
      "Ranked #24 nationally. OSU is one of the largest universities in the US. Oberlin has the oldest coeducational and racial integration history.",
  },
  ok: {
    literacyRate: 87,
    avgSchoolingYears: 12.9,
    topSchools: [
      {
        name: "University of Oklahoma (OU Norman)",
        rankTag: "#195 National Univ.",
        type: "Public",
      },
      {
        name: "Oklahoma State University (OSU)",
        rankTag: "#195 National Univ.",
        type: "Public",
      },
      {
        name: "Oral Roberts University",
        rankTag: "Top Christian OK",
        type: "Private",
      },
      {
        name: "University of Tulsa",
        rankTag: "Top Private OK",
        type: "Research",
      },
    ],
    eduNotes:
      "Ranked #45 nationally. OU petroleum engineering is one of the best in the world.",
  },
  or: {
    literacyRate: 91,
    avgSchoolingYears: 13.5,
    topSchools: [
      {
        name: "University of Oregon (UO Eugene)",
        rankTag: "#104 National Univ.",
        type: "Public",
      },
      {
        name: "Oregon State University (OSU)",
        rankTag: "#133 National Univ.",
        type: "Research",
      },
      {
        name: "Reed College",
        rankTag: "#78 Liberal Arts / Top Science",
        type: "Liberal Arts",
      },
      {
        name: "Lewis & Clark College",
        rankTag: "Top Liberal Arts OR",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #19 nationally. Reed College is known as producing more Rhodes Scholars per capita than most schools.",
  },
  pa: {
    literacyRate: 92,
    avgSchoolingYears: 13.8,
    topSchools: [
      {
        name: "University of Pennsylvania (Penn)",
        rankTag: "#6 National / Ivy League",
        type: "Private",
      },
      {
        name: "Carnegie Mellon University (CMU)",
        rankTag: "#22 National / #1 AI+CS",
        type: "Technical",
      },
      {
        name: "Villanova University",
        rankTag: "Top Catholic PA",
        type: "Private",
      },
      {
        name: "Penn State University Park",
        rankTag: "#67 National Public",
        type: "Public",
      },
      {
        name: "Swarthmore College",
        rankTag: "#3 Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #15 nationally. CMU's CS and AI programs are world-class; Penn's Wharton School is the top undergrad business program.",
  },
  ri: {
    literacyRate: 91,
    avgSchoolingYears: 13.6,
    topSchools: [
      {
        name: "Brown University",
        rankTag: "#9 National / Ivy League",
        type: "Private",
      },
      {
        name: "Rhode Island School of Design (RISD)",
        rankTag: "#1 Art+Design School",
        type: "Research",
      },
      {
        name: "Roger Williams University",
        rankTag: "Top Law RI",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #21 nationally. Brown has the Open Curriculum (no core requirements). RISD is globally renowned in art and design.",
  },
  sc: {
    literacyRate: 86,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "Clemson University",
        rankTag: "#74 National / Top Engineering",
        type: "Technical",
      },
      {
        name: "University of South Carolina (UofSC)",
        rankTag: "#110 National Univ.",
        type: "Public",
      },
      {
        name: "College of Charleston",
        rankTag: "Top Public Liberal Arts SC",
        type: "Liberal Arts",
      },
      {
        name: "Furman University",
        rankTag: "#43 Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #43 nationally. Clemson's automotive engineering program is boosted by BMW and Michelin plants nearby.",
  },
  sd: {
    literacyRate: 92,
    avgSchoolingYears: 13.4,
    topSchools: [
      {
        name: "South Dakota State University (SDSU)",
        rankTag: "#175 National Univ.",
        type: "Public",
      },
      {
        name: "University of South Dakota (USD)",
        rankTag: "Top Law+Medicine SD",
        type: "Public",
      },
      {
        name: "Augustana University",
        rankTag: "Top Private Liberal Arts SD",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #17 nationally. High graduation rates; SDSU's dairy science and ag programs are nationally recognized.",
  },
  tn: {
    literacyRate: 87,
    avgSchoolingYears: 12.9,
    topSchools: [
      {
        name: "Vanderbilt University",
        rankTag: "#18 National",
        type: "Private",
      },
      {
        name: "University of Tennessee Knoxville (UTK)",
        rankTag: "#104 National Univ.",
        type: "Public",
      },
      {
        name: "Rhodes College",
        rankTag: "#51 Liberal Arts",
        type: "Liberal Arts",
      },
      { name: "Fisk University", rankTag: "Historic HBCU TN", type: "HBCU" },
    ],
    eduNotes:
      "Ranked #41 nationally. Vanderbilt is a top-20 national university with world-class medical and business schools.",
  },
  tx: {
    literacyRate: 88,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "University of Texas at Austin (UT Austin)",
        rankTag: "#32 National Public / Top Business+Law",
        type: "Public",
      },
      {
        name: "Rice University",
        rankTag: "#17 National / #1 TX Private",
        type: "Research",
      },
      {
        name: "Texas A&M University",
        rankTag: "#52 National Public",
        type: "Research",
      },
      {
        name: "SMU (Southern Methodist University)",
        rankTag: "Top Business TX",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #38 nationally. UT Austin is a flagship research giant; Rice is in the global elite for science.",
  },
  ut: {
    literacyRate: 93,
    avgSchoolingYears: 13.8,
    topSchools: [
      {
        name: "University of Utah",
        rankTag: "#104 National Univ. / Top Silicon Slopes",
        type: "Research",
      },
      {
        name: "Brigham Young University (BYU)",
        rankTag: "#105 National Univ.",
        type: "Private",
      },
      {
        name: "Utah State University (USU)",
        rankTag: "Top Ag+Eng UT",
        type: "Public",
      },
      {
        name: "Westminster University",
        rankTag: "Top Private Liberal Arts UT",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #10 nationally. 'Silicon Slopes' tech ecosystem centers on U of Utah and BYU alumni networks.",
  },
  vt: {
    literacyRate: 95,
    avgSchoolingYears: 14.2,
    topSchools: [
      {
        name: "Middlebury College",
        rankTag: "#6 Liberal Arts / Top Languages",
        type: "Liberal Arts",
      },
      {
        name: "University of Vermont (UVM)",
        rankTag: "#104 National Univ.",
        type: "Research",
      },
      {
        name: "Norwich University",
        rankTag: "Oldest Military College US",
        type: "Technical",
      },
    ],
    eduNotes:
      "Ranked #9 nationally. Middlebury's language schools are the gold standard for language immersion in the US.",
  },
  va: {
    literacyRate: 92,
    avgSchoolingYears: 14.1,
    topSchools: [
      {
        name: "University of Virginia (UVA)",
        rankTag: "#25 National / #3 Public",
        type: "Public",
      },
      {
        name: "William & Mary",
        rankTag: "#33 National Public / 2nd Oldest US",
        type: "Public",
      },
      {
        name: "Virginia Tech (VT)",
        rankTag: "#62 National / Top Engineering",
        type: "Technical",
      },
      {
        name: "Washington and Lee University",
        rankTag: "#11 Liberal Arts",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #2 nationally. UVA, founded by Thomas Jefferson, is one of the top public universities. VA has 6 top-50 national universities.",
  },
  wa: {
    literacyRate: 93,
    avgSchoolingYears: 13.8,
    topSchools: [
      {
        name: "University of Washington (UW Seattle)",
        rankTag: "#53 National / Top CS+Medicine",
        type: "Research",
      },
      {
        name: "Washington State University (WSU)",
        rankTag: "#133 National Univ.",
        type: "Public",
      },
      {
        name: "Whitman College",
        rankTag: "#35 Liberal Arts",
        type: "Liberal Arts",
      },
      { name: "Seattle University", rankTag: "Top Jesuit WA", type: "Private" },
    ],
    eduNotes:
      "Ranked #11 nationally. UW Seattle is one of the top public research universities globally; Amazon/Microsoft feed massive CS talent pipeline.",
  },
  wv: {
    literacyRate: 85,
    avgSchoolingYears: 12.6,
    topSchools: [
      {
        name: "West Virginia University (WVU)",
        rankTag: "#195 National Univ.",
        type: "Research",
      },
      { name: "Marshall University", rankTag: "Top Public WV", type: "Public" },
      {
        name: "Bethany College",
        rankTag: "Top Liberal Arts WV",
        type: "Liberal Arts",
      },
    ],
    eduNotes:
      "Ranked #48 nationally. WVU has strong programs in energy, medicine, and forensic science tied to state industries.",
  },
  wi: {
    literacyRate: 92,
    avgSchoolingYears: 13.6,
    topSchools: [
      {
        name: "University of Wisconsin-Madison (UW)",
        rankTag: "#35 National / #51 World",
        type: "Research",
      },
      {
        name: "Marquette University",
        rankTag: "Top Jesuit WI",
        type: "Private",
      },
      {
        name: "Lawrence University",
        rankTag: "Top Liberal Arts WI",
        type: "Liberal Arts",
      },
      {
        name: "Carroll University",
        rankTag: "Top Private WI",
        type: "Private",
      },
    ],
    eduNotes:
      "Ranked #20 nationally. UW-Madison is a top public research university; Wisconsin Idea integrates university expertise with state policy.",
  },
  wy: {
    literacyRate: 92,
    avgSchoolingYears: 13.0,
    topSchools: [
      {
        name: "University of Wyoming (UW Laramie)",
        rankTag: "#195 National Univ.",
        type: "Public",
      },
      {
        name: "Western Wyoming Community College",
        rankTag: "Top 2-Year WY",
        type: "Public",
      },
    ],
    eduNotes:
      "Ranked #37 nationally. Wyoming has only one four-year public university — the University of Wyoming — serving the entire state.",
  },
};


/**
 * Education attainment from the Census Bureau's ACS, with the major
 * universities kept from the written table by name and kind - the kind as a
 * chip, like a leader's ideology. Each is drawn
 * as the country window draws a university (UniversityList): Wikidata's
 * one-line description under its name and the year it was founded, and it
 * opens to the opening of its Wikipedia article (stateUniversities.ts,
 * build-state-universities.cjs).
 *
 * Replaced: a literacy rate and "average schooling" per state with no source
 * or year, an education rank credited to US News that could not be checked,
 * rank tags on each university, uncited notes, and a DEFAULT that gave any
 * state without an entry a "State University" and a "State Technical College".
 */
function StateEducationPanel({ state }: { state: USState }) {
  const e = STATE_INDICATORS[state.id]?.education;
  const schools = STATE_EDUCATION[state.id]?.topSchools ?? [];
  // Its public schools, as asked: the National Center for Education Statistics' state tables, each with its year.
  const pub = STATE_SCHOOLS[state.name];
  const hasPub = Boolean(pub && (pub.grad != null || pub.spend != null || pub.ratio != null || pub.pupils != null));
  if (!e && schools.length === 0 && !hasPub) return null;

  return (
    <div className="modal-tile rounded-lg p-4 mt-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 bg-indigo-500/10 rounded-md border border-indigo-500/20 shrink-0">
          <span className="text-indigo-400 flex items-center">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3zM5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z" />
            </svg>
          </span>
        </div>
        <div>
          <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest">
            Education
          </h3>
          <p className="text-[10px] text-muted-foreground font-sans mt-0.5">
            {[e ? `Adults 25 and over, American Community Survey ${e.y}` : null, hasPub ? "its public schools, NCES" : null, !e && !hasPub ? "Major universities" : null].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      {e && (
        <div className="mb-4">
          <ChartTitle>How far adults went in school · % of those 25 and over · {e.y}</ChartTitle>
          <MeasureBars
            max={100}
            label={`Schooling of adults in ${state.name}`}
            rows={[
              { label: "High school diploma or higher", value: e.highSchoolOrHigherPct, text: `${e.highSchoolOrHigherPct}%` },
              { label: "Bachelor's degree or higher", value: e.bachelorsOrHigherPct, text: `${e.bachelorsOrHigherPct}%` },
            ]}
          />
        </div>
      )}

      {hasPub && pub && (
        <div className="mb-4">
          <ChartTitle>Its public schools · National Center for Education Statistics</ChartTitle>
          {pub.grad != null && <FigureRow label="Finish high school in four years" value={`${pub.grad}%`} sub={`the adjusted cohort graduation rate · ${STATE_SCHOOLS_SOURCES.grad.year}`} />}
          {pub.spend != null && <FigureRow label="Spent on each pupil" value={`$${pub.spend.toLocaleString("en-US")}`} sub={`current spending, a year · ${STATE_SCHOOLS_SOURCES.spend.year}`} />}
          {pub.ratio != null && <FigureRow label="Pupils to a teacher" value={pub.ratio.toFixed(1)} sub={STATE_SCHOOLS_SOURCES.ratio.year} />}
          {pub.pupils != null && <FigureRow label="Pupils in its public schools" value={pub.pupils.toLocaleString("en-US")} sub={STATE_SCHOOLS_SOURCES.pupils.year} />}
        </div>
      )}

      {schools.length > 0 && (
        <div className="mb-3">
          <ChartTitle>Major universities · open one for what it is about and known for</ChartTitle>
          <UniversityList list={schools.map((u) => ({ name: u.name, tag: u.type, ...STATE_UNIVERSITIES[state.id]?.[u.name] }))} />
          <ChartNote className="mt-3">
            The schools listed, and the chip beside each, are the site's own notes. What each is and the year it was founded are Wikidata's - the year
            only where the school's Wikipedia article gives the same one - and what it is known for is the opening of that article.
          </ChartNote>
        </div>
      )}
      <SourceLink
        sources={[
          ...(e ? [STATE_SOURCES.acs] : []),
          ...(pub?.grad != null ? [STATE_SCHOOLS_SOURCES.grad] : []),
          ...(pub?.spend != null ? [STATE_SCHOOLS_SOURCES.spend] : []),
          ...(pub?.ratio != null ? [STATE_SCHOOLS_SOURCES.ratio] : []),
          ...(pub?.pupils != null ? [STATE_SCHOOLS_SOURCES.pupils] : []),
          ...(schools.length > 0 ? [STATE_UNIVERSITIES_SOURCE] : []),
        ]}
        className="mt-2"
      />
    </div>
  );
}

// ─── Legal Status Data ────────────────────────────────────────────────────────
type LegalStatusValue =
  | "Legal"
  | "Illegal"
  | "Decriminalized"
  | "Medical Only"
  | "Restricted"
  | "Varies";

interface LegalStatusItem {
  topic: string;
  icon: string;
  status: LegalStatusValue;
  note?: string;
}

const STATUS_BADGE: Record<LegalStatusValue, string> = {
  Legal: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  Illegal: "text-red-400 bg-red-500/10 border-red-500/30",
  Decriminalized: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
  "Medical Only": "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
  Restricted: "text-orange-400 bg-orange-500/10 border-orange-500/30",
  Varies: "text-violet-400 bg-violet-500/10 border-violet-500/30",
};

const STATE_LEGAL_STATUS: Record<string, LegalStatusItem[]> = {
  al: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "No medical either; possession is a misdemeanor",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Compassion Act (2021) — limited CBD/low-THC",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; no rape/incest exceptions",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2023",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required",
    },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "Federal law applies",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; nitrogen hypoxia used 2024",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No red flag / ERPO law enacted",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale of raw milk prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "No clear statutory framework; courts may not enforce",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  ak: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2014 (Measure 2); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 1998",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected by state constitution",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry; no license required",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not authorized",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1957",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Enforceable surrogacy agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  az: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2020 (Prop 207); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2010",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Restricted",
      note: "15-week ban (SB 1164); limited exceptions",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2010",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law enacted",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and retail permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Enforceable contracts; progressive framework",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal compact",
    },
  ],
  ar: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "Ballot measure failed 2022",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Legal since 2016 amendment",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; no rape/incest exceptions",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2013",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    { topic: "Sports Betting", icon: "🎲", status: "Illegal" },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "No statutory framework; unenforced",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  ca: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2016 (Prop 64); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 1996 (Prop 215)",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Decriminalized",
      note: "Decrim in several cities; SB 58 (2023) decrim for adults",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "No gestational limits; state constitution protected",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; 'good cause' removed by Bruen",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Generally banned in public",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not yet authorized statewide",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Restricted",
      note: "On moratorium since 2019",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "End of Life Option Act (2015)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "GVRO enacted 2014; one of the first in nation",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Most consumer fireworks banned; localities vary",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale allowed; licensed dairies only",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Fully enforceable; most permissive state",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized; tribal gaming only",
    },
  ],
  co: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "First state to legalize (2012); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2000",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Legal",
      note: "Prop 122 (2022) legalized regulated use; 21+",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "No restrictions at any gestational age",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "Localities may restrict",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2020",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "End of Life Options Act (2016)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2019",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide; localities vary",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and herdshare permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Fully enforceable agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized statewide",
    },
  ],
  ct: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2021; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2012",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected through viability and beyond for health",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; discretionary",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Restricted",
      note: "Permit required",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished prospectively 2012",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Death with Dignity Act (2021)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 1999 — one of the first in nation",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Legally recognized and enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino and poker authorized 2021",
    },
  ],
  de: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2023; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2011",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected through viability",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit needed",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2018",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Struck down by DE Supreme Court 2016",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Enforceable agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming authorized 2012",
    },
  ],
  fl: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "Ballot measure narrowly failed Nov 2024 (needed 60%)",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Amendment 2 (2016)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "6-week ban (SB 300) in effect since May 2024",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2023 (HB 543)",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Open carry generally prohibited",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Seminole compact authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; reduced jury threshold to 8/12 in 2023",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "Risk Protection Order enacted 2018 after Parkland",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Legal only for certain agricultural uses; consumer use technically prohibited but widely sold",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited; pet food loophole exists",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Comprehensive Surrogacy Act (2015)",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal compact",
    },
  ],
  ga: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Low-THC oil only (HB 324, 2019)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "6-week ban (LIFE Act) since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2022",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "Weapons Carry License not required for open carry",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not yet authorized",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Enforceable gestational surrogacy agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  hi: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2024; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2000",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected under state law; no gestational limits",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue post-Bruen",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Generally prohibited",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    { topic: "Sports Betting", icon: "🎲", status: "Illegal" },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1957",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Our Care Our Choice Act (2018)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2020",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide due to fire risk",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  id: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "No medical program; CBD only (hemp-derived)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law active since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2016",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    { topic: "Sports Betting", icon: "🎲", status: "Illegal" },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law; preempts local ordinances",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "No statutory framework; agreements may be unenforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  il: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2019; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2013",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Decriminalized",
      note: "Decrim in Chicago; statewide still illegal",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Codified right; sanctuary state post-Dobbs",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; only state that was last to allow CC",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Prohibited in most public places",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2011",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "FOID-based firearm removal; ERPO enacted 2019",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale of raw milk prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Gestational Surrogacy Act (2004) — fully enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online sports betting and casino gaming authorized 2019",
    },
    {
      topic: "Cash Bail",
      icon: "🏦",
      status: "Illegal",
      note: "SAFE-T Act eliminated cash bail statewide (Jan 2023) — first in US",
    },
    {
      topic: "Assault Weapons",
      icon: "⚙️",
      status: "Illegal",
      note: "Assault weapons ban enacted Jan 2023 (PICA); challenged in courts",
    },
  ],
  in: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "No medical program",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; first post-Dobbs state to pass a ban",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2022",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "Surrogacy contracts void and unenforceable under state law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  ia: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Very restricted CBD/low-THC program",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "6-week ban effective 2024",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2021",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1965",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts apply case-by-case",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  ks: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    { topic: "Medical Cannabis", icon: "💊", status: "Illegal" },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Voters rejected abortion ban 59-41% in 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2015",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2022",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active but moratorium since 1994 (no executions)",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted; limited retail",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; court enforcement varies",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  ky: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Legalized 2023; program launching 2025",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law active since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2019",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not yet authorized",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; enforceability unclear",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  la: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Decriminalized",
      note: "Decrim (≤14g = civil fine); not fully legal",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Medical program active since 2015",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2024 (July)",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; most executions per capita",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "Surrogacy contracts void under Louisiana law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online sports betting authorized 2021; casino gaming via tribal compact",
    },
  ],
  me: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2016; retail sales since 2020",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 1999",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected; no gestational limit in state law",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2015",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2022",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1887",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Death with Dignity Act (2019)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "Yellow Flag Law enacted 2024 after Lewiston shooting",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal; local rules vary",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements legally recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  md: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2023; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2014",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Constitutional right enshrined Nov 2024",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; restrictive but shall-issue post-Bruen",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Not generally permitted",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2013",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "End-of-Life Option Act (2023)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Maryland Family Law recognizes gestational surrogacy",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming authorized 2021",
    },
  ],
  ma: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2016; first East Coast state",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2012",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected through 24 weeks; beyond for health",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "License required; may-issue transitioning to shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Restricted",
      note: "Technically allowed with license; uncommon",
    },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "First state to legalize (2004)",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2022",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1984",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm and retail sales permitted with permit",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy contracts enforceable under state law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Online casino gaming not yet authorized",
    },
  ],
  mi: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "First Midwest state; legal since 2018",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2008",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Decriminalized",
      note: "Decrim in Ann Arbor, Detroit; statewide still illegal",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Constitutional right enshrined by Proposal 3 (2022)",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "CPL required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required; local restrictions apply",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1847 — first English-speaking jurisdiction",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2023",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal; local rules vary",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and herdshare permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Michigan Surrogate Parenting Act updated; enforceable agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming and poker authorized 2019",
    },
  ],
  mn: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2023; retail sales began 2025",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2014",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Codified right; protected under state constitution",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Restricted",
      note: "Technically allowed with permit",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not yet authorized (tribal gaming exists)",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1911",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "End of Life Option Act (2023)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2023",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Only certain consumer fireworks permitted; no aerial fireworks",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Parentage Act recognizes surrogacy agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal gaming",
    },
  ],
  ms: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Program active since 2022 (after court voided Measure 1)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; Mississippi ban was the Dobbs case",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2013",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Long authorized at casinos",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "No statutory framework; historically not enforced",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Land-based casino only; no online platform",
    },
  ],
  mo: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2022 (Amendment 3); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2018",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Amendment 3 (2024) restored abortion rights; overrode prior ban",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2016; 19+",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not yet authorized",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; among most active states",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO — state law preempts local red flag ordinances",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and cow-share programs permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts enforce on case-by-case basis",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  mt: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2020 (CI-118); retail since 2022",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2004",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "CI-128 (2024) enshrined constitutional right",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2021",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active but rarely used",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Allowed by court ruling (Baxter v. Montana, 2009)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal; county restrictions vary",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal gaming",
    },
  ],
  ne: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Initiative 437 (2024) passed; implementation ongoing",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Initiative 438 (2024) passed simultaneously",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "12-week ban (LB 574) since 2023",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2023",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Limited to keno and horse racing; expanded 2024",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; voters rejected abolition in 2016",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and herdshare permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts may enforce",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized statewide",
    },
  ],
  nv: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2016; over $1B in annual sales",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2001",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected through 24 weeks since 1990 referendum",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required in most areas",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Legal for decades; the original sports betting state",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; rarely carried out",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "End of Life Option Act (2023 — effective 2024)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2019",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide; Clark County restricted",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Nevada Parentage Act fully recognizes surrogacy",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online poker authorized since 2013; full online casino gaming",
    },
  ],
  nh: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legalized 2024 — last New England state to do so",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Therapeutic Cannabis Program since 2013",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Restricted",
      note: "24-week ban with limited exceptions",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2017; only New England state",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "First in New England; authorized 2019",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2019 (legislature override of veto)",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO — Live Free or Die ethos prevails",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail and direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond DraftKings fantasy",
    },
  ],
  nj: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2021 (Public Question 1); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2010",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Codified right; sanctuary state post-Dobbs",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; most public spaces designated sensitive areas",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Effectively prohibited",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "NJ was the state that challenged the federal ban (Murphy v. NCAA)",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2007",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Aid in Dying for the Terminally Ill Act (2019)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2019",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "New Jersey Gestational Carrier Agreement Act (2018)",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming and poker authorized 2013",
    },
  ],
  nm: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2021; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2007",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "No restrictions; major destination for TX patients",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Tribal compact only",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2009",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Elizabeth Whitefield End of Life Options Act (2021)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2020",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Seasonal bans during fire danger; localities restrict heavily",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm and retail sales permitted with licensing",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal compact",
    },
  ],
  ny: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2021; retail rollout ongoing",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2014",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Illegal",
      note: "Bills introduced but not passed",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Protected through 24 weeks; beyond for health",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; strict sensitive locations post-Bruen",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Illegal",
      note: "Effectively prohibited statewide",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Mobile betting since 2022",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Court struck it down 2004; never reinstated",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2019; expanded 2022",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale permitted with license; on-farm sales allowed",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Child-Parent Security Act (2021) — fully enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Online casino gaming not yet authorized; legislation pending",
    },
  ],
  nc: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "NC Farm Act (2023) — hemp/CBD only; full med bill stalled",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Restricted",
      note: "12-week ban (SB 20) since July 2023; exceptions apply",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2023; mobile sports betting launched 2024",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; Racial Justice Act repeal controversies",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law enacted",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Limited consumer fireworks; aerial prohibited without permit",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted; not at retail",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements recognized; no prohibitive statute",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not yet authorized",
    },
  ],
  nd: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "Ballot measure failed 2022",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Legal since 2016 (Measure 5)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban active since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2017",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Not authorized",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Authorized but no execution since 1905",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "Surrogacy contracts void and unenforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  oh: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Issue 2 (2023) legalized; 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2016",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Issue 1 (2023) enshrined constitutional right to abortion",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2022",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Mobile betting launched Jan 2023",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; moratorium since 2021 pending drug supply issues",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2024",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide since 2022",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and herdshare permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Gestational surrogacy legally recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Online casino gaming not yet authorized",
    },
  ],
  ok: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "SQ 820 failed March 2023",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "SQ 788 (2018); most licenses per capita in US",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Banned at fertilization; among strictest in US",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2019; 21+",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Restricted",
      note: "Tribal compacts only",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; resumed 2021 after pause",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements enforceable under state law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal gaming",
    },
  ],
  or: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2014; first state to decriminalize all drugs (2020)",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 1998",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Legal",
      note: "Measure 109 (2020) — supervised therapeutic use centers; 21+",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "No gestational limits; insurance must cover",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit-to-purchase (Measure 114) being litigated",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Restricted",
      note: "Local jurisdictions may ban",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized via lottery",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Restricted",
      note: "On moratorium since 2011",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Death with Dignity Act (1994) — first in the nation",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018; expanded by Measure 114",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide; fire risk",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm and retail sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Fully enforceable surrogacy agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized statewide",
    },
  ],
  pa: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "Legislature has not passed legalization despite bills",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "One of the largest medical markets; since 2016",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Restricted",
      note: "24-week limit with 24-hr wait; no new restrictions post-Dobbs",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "License required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No license required outside Philadelphia",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2017; among first states",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Restricted",
      note: "Moratorium declared by governor; not abolished",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2023 under Gov. Shapiro",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal for PA residents since 2017",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale permitted with permit — PA has one of the largest raw milk markets",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts handle case-by-case",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming and poker authorized 2017",
    },
  ],
  ri: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Legal since 2022; retail sales began Dec 2022",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2006",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Codified right through viability (SB 648, 2019)",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Attorney General issues permits; may-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Restricted",
      note: "Technically allowed; rarely practiced",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2018",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1984",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Rhode Island Medical Aid in Dying Act (2023)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Illegal",
      note: "Retail sale prohibited",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Legal",
      note: "Online casino gaming authorized 2023",
    },
  ],
  sc: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "No recreational or comprehensive medical program; hemp CBD only",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "Compassionate Care Act has failed repeatedly in the SC Senate",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "6-week ban (S.474) upheld by SC Supreme Court in August 2023",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since March 7, 2024 (H.3594); 18+",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "Open carry also allowed permitless since H.3594",
    },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "Federal law applies; SC constitution still has ban language",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "One of few states with no legal sports betting framework",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; SC resumed executions in 2024 using firing squad",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law enacted",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Gestational surrogacy agreements legally recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized",
    },
  ],
  sd: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "Delayed by Gov. Noem challenge; legal since 2023",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Amendment A (2020) passed; program active",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law activated immediately on Dobbs",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2019",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Restricted",
      note: "In-person only in Deadwood; no mobile",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm and retail sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts may enforce case-by-case",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond Deadwood casinos",
    },
  ],
  tn: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "No program; hemp-derived CBD allowed",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law with exception for mother's life only",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2021; 21+",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2019; online only",
    },
    { topic: "Death Penalty", icon: "⚖️", status: "Legal", note: "Active" },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO — effort to pass failed after Covenant School shooting",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Illegal",
      note: "Surrogacy contracts unenforceable under TN law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "No online casino gaming authorized",
    },
  ],
  tx: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Compassionate Use Program; very limited THC cap",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "SB 8 (6-week) + trigger ban; criminal penalties for providers",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2021 (HB 1927)",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "Long gun open carry; handgun open carry with permit prior; now permitless",
    },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "Federal law; Texas AG argued against in 2021",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Legislature has rejected multiple times",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Most executions of any state in the US",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO — legislature blocked after El Paso and Uvalde shootings",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp; TX passed law to nullify federal rules (blocked by courts)",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal in most of TX; ban within city limits varies",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale from licensed dairy permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Texas Family Code recognizes gestational agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized; frequent legalization attempts blocked",
    },
  ],
  ut: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Prop 2 (2018); legislature modified program significantly",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Trigger ban with rape/incest/health exceptions; court injunctions ongoing",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2021",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Illegal",
      note: "Banned; state constitution prohibits gambling",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; firing squad option restored 2015",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2019",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Seasonal bans; fire danger — desert climate means strict restrictions",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail sale with permit; direct farm sales also permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Utah Parentage Act recognizes gestational surrogacy agreements",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Prohibited by state constitution",
    },
  ],
  vt: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "First state to legalize via legislature (2018); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2004",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Constitutional right enshrined by Prop 5 (2022); 77% voted yes",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Never required a permit; constitutional carry since founding",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "First state to legalize via legislature override (2009)",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2023",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1964",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Patient Choice and Control at End of Life Act (2013)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2018",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Illegal",
      note: "Consumer fireworks banned statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail and direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements legally recognized",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond state sports betting",
    },
  ],
  va: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "First Southern state to legalize via legislature (2021); retail since 2024",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 2018",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Restricted",
      note: "15-week ban enacted 2023 by GOP-led legislature; governor signed",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required; localities may limit in some areas",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Authorized 2020; one of the biggest markets",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 2021 — first Southern state to do so",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2020 as part of broader gun safety package",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Localities control; most urban areas ban consumer fireworks",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail and direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Surrogacy agreements recognized and enforceable",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Online casino gaming not authorized",
    },
  ],
  wa: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Legal",
      note: "First state to legalize (tie with CO in 2012); 21+",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Legal",
      note: "Legal since 1998",
    },
    {
      topic: "Psilocybin / Mushrooms",
      icon: "🍄",
      status: "Decriminalized",
      note: "SB 5263 (2023) created working group; personal use decriminalized",
    },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Legal",
      note: "Shield law protects providers; no gestational limits in state law",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Permit required; shall-issue; assault weapons restricted",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required; some local restrictions",
    },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Restricted",
      note: "Tribal casinos only; online not yet authorized",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Restricted",
      note: "Moratorium since 2014; court struck it as unconstitutional in 2018",
    },
    {
      topic: "Physician-Assisted Dying",
      icon: "🏥",
      status: "Legal",
      note: "Death with Dignity Act (2008)",
    },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Legal",
      note: "ERPO enacted 2016 — one of the first states",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Illegal",
      note: "Banned statewide",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Restricted",
      note: "Consumer fireworks banned in most areas; local exceptions in rural counties",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Retail and direct farm sales permitted with licensing",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Legal",
      note: "Washington Uniform Parentage Act fully supports surrogacy",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized statewide",
    },
  ],
  wv: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Medical Only",
      note: "Medical Cannabis Act (2017); program launched 2019",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Near-total ban; trigger law since 2022",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2016",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "First state to launch mobile sports betting after PASPA repeal",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1965",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; enforceability unclear",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond sports betting",
    },
  ],
  wi: [
    {
      topic: "Recreational Cannabis",
      icon: "🌿",
      status: "Illegal",
      note: "Gov. Evers has vetoed GOP-backed partial legalization; no law passed",
    },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "No medical program; limited hemp-derived CBD only",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "1849 near-total ban revived by Dobbs; enforcement disputed but chilling effect real",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Restricted",
      note: "Carry permit required (CCW); shall-issue; no permitless carry",
    },
    {
      topic: "Open Carry",
      icon: "🛡️",
      status: "Legal",
      note: "No permit required for open carry; localities cannot restrict",
    },
    {
      topic: "Same-Sex Marriage",
      icon: "🏳️‍🌈",
      status: "Legal",
      note: "Federal law applies; WI constitution still has ban language from 2006",
    },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Restricted",
      note: "Tribal casinos only; no commercial or online sports betting",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Illegal",
      note: "Abolished 1853 — one of the first states to abolish",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO — GOP-controlled legislature has blocked all efforts",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks legal statewide; local rules may apply",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales and herdshare programs permitted; WI is a major dairy state",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; courts vary on enforceability",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond tribal gaming compacts",
    },
  ],
  wy: [
    { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
    {
      topic: "Medical Cannabis",
      icon: "💊",
      status: "Illegal",
      note: "No program; CBD-only (hemp-derived)",
    },
    { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
    {
      topic: "Abortion",
      icon: "⚕️",
      status: "Illegal",
      note: "Trigger ban + felony statute; courts have issued injunctions",
    },
    {
      topic: "Concealed Carry",
      icon: "🔫",
      status: "Legal",
      note: "Permitless carry since 2011; one of the first states",
    },
    { topic: "Open Carry", icon: "🛡️", status: "Legal" },
    { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
    {
      topic: "Sports Betting",
      icon: "🎲",
      status: "Legal",
      note: "Mobile sports betting authorized 2021",
    },
    {
      topic: "Death Penalty",
      icon: "⚖️",
      status: "Legal",
      note: "Active; rarely used",
    },
    { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
    {
      topic: "Red Flag Law",
      icon: "🚩",
      status: "Illegal",
      note: "No ERPO / red flag law",
    },
    {
      topic: "Suppressors / Silencers",
      icon: "🔇",
      status: "Legal",
      note: "Legal with federal NFA tax stamp",
    },
    {
      topic: "Recreational Fireworks",
      icon: "🎆",
      status: "Legal",
      note: "Consumer fireworks broadly legal statewide",
    },
    {
      topic: "Raw Milk Sales",
      icon: "🥛",
      status: "Legal",
      note: "Direct farm sales permitted",
    },
    {
      topic: "Commercial Surrogacy",
      icon: "👶",
      status: "Varies",
      note: "No specific statute; limited case law",
    },
    {
      topic: "Online Gambling / Poker",
      icon: "🃏",
      status: "Illegal",
      note: "Not authorized beyond mobile sports betting",
    },
  ],
};

const DEFAULT_LEGAL_STATUS: LegalStatusItem[] = [
  { topic: "Recreational Cannabis", icon: "🌿", status: "Illegal" },
  { topic: "Medical Cannabis", icon: "💊", status: "Medical Only" },
  { topic: "Psilocybin / Mushrooms", icon: "🍄", status: "Illegal" },
  { topic: "Abortion", icon: "⚕️", status: "Restricted" },
  {
    topic: "Concealed Carry",
    icon: "🔫",
    status: "Restricted",
    note: "Permit required",
  },
  { topic: "Open Carry", icon: "🛡️", status: "Varies" },
  { topic: "Same-Sex Marriage", icon: "🏳️‍🌈", status: "Legal" },
  { topic: "Sports Betting", icon: "🎲", status: "Varies" },
  { topic: "Death Penalty", icon: "⚖️", status: "Varies" },
  { topic: "Physician-Assisted Dying", icon: "🏥", status: "Illegal" },
];


/** What a status says of a topic, as a sentence: the list's own status and no more - "listed as", since the list is a compiled summary not yet checked against statute. */
const STATUS_SAID: Record<LegalStatusValue, string> = {
  Legal: "is listed as legal",
  Illegal: "is listed as illegal",
  Decriminalized: "is listed as decriminalized: not legal, but not prosecuted as a crime",
  "Medical Only": "is listed as legal for medical use only",
  Restricted: "is listed as legal with restrictions",
  Varies: "is listed as depending on the place or the circumstance",
};
/** The dot beside each row: the hue of its status badge. */
const STATUS_DOT: Record<LegalStatusValue, string> = { Legal: "#34d399", Illegal: "#f87171", Decriminalized: "#facc15", "Medical Only": "#22d3ee", Restricted: "#fb923c", Varies: "#a78bfa" };

function LegalStatusGrid({ state }: { state: USState }) {
  const items = STATE_LEGAL_STATUS[state.id] ?? DEFAULT_LEGAL_STATUS;
  const legalCount = items.filter((i) => i.status === "Legal").length;
  const illegalCount = items.filter((i) => i.status === "Illegal").length;
  const restrictedCount = items.filter(
    (i) =>
      i.status === "Restricted" ||
      i.status === "Medical Only" ||
      i.status === "Decriminalized" ||
      i.status === "Varies",
  ).length;

  return (
    <div className="modal-tile rounded-xl p-4 border border-border/50">
      {/* Section header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold font-sans text-foreground">
            What&#39;s Legal in {state.name}?
          </p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded-full border text-emerald-400 bg-emerald-500/10 border-emerald-500/30">
            {legalCount} legal
          </span>
          <span className="px-2 py-0.5 rounded-full border text-red-400 bg-red-500/10 border-red-500/30">
            {illegalCount} illegal
          </span>
          {restrictedCount > 0 && (
            <span className="px-2 py-0.5 rounded-full border text-yellow-400 bg-yellow-500/10 border-yellow-500/30">
              {restrictedCount} restricted
            </span>
          )}
        </div>
      </div>

      {/* Each topic as a sentence, with what the list notes of it under it: a row a topic, as a country's list has them. */}
      <div className="flex flex-col gap-2">
        {items.map((item, i) => (
          <div
            key={i}
            className="flex items-start gap-2.5 p-3 rounded-lg bg-background/40 border border-border/30"
          >
            <span aria-hidden className="w-2 h-2 rounded-full shrink-0 mt-1.5" style={{ background: STATUS_DOT[item.status] }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-sans text-foreground leading-snug">
                <span className="font-semibold">{item.topic}</span> {STATUS_SAID[item.status]} in {state.name}.
              </p>
              {item.note && (
                <p className="text-[11px] font-sans text-muted-foreground mt-1 leading-snug">
                  {item.note}
                </p>
              )}
            </div>
            <span
              className={`text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${STATUS_BADGE[item.status]}`}
            >
              {item.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StateLawsTab({ state }: { state: USState }) {
  return (
    <div className="space-y-4">
      {/* Section intro */}
      <div className="flex items-center gap-3 p-4 modal-tile rounded-xl border border-border/60">
        <div className="p-2 bg-secondary/15 rounded-lg shrink-0">
          <Scales size={16} weight="fill" className="text-secondary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold font-sans text-foreground">
            {state.name} · Legal Status Guide
          </p>
          <p className="text-xs text-muted-foreground font-sans mt-0.5">
            What is legal, illegal, restricted, or varies by topic in this state
          </p>
          {/* This header cited the congress-legislators, apportionment and
              governors datasets, none of which say anything about state law.
              The statuses below are written by hand and have not yet been
              checked against statute, so the page says that instead. */}
          <p className="text-[10px] text-muted-foreground font-sans mt-1.5 leading-relaxed">
            Compiled summary, not yet checked against each state's statutes.
            Laws change; confirm with official state sources before relying
            on any entry.
          </p>
        </div>
      </div>

      {/* Legal Status Grid — full focus */}
      <LegalStatusGrid state={state} />

      {/* What is illegal and legal in the United States as the UK Foreign Office's travel advice tells it stood here; it was taken off, as asked. */}
    </div>
  );
}

// ─── State location map using an SVG iframe from simplemaps ──────────────────
function StateMapTab({ state }: { state: USState }) {
  // Use a free embedded map from simplemaps (no key needed for basic embed)
  // We construct a Google Maps embed focused on the state
  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(state.name + ", USA")}&z=6&output=embed&t=m`;

  const regionColors: Record<string, string> = {
    West: "from-blue-500/20 to-cyan-500/10",
    South: "from-green-500/20 to-emerald-500/10",
    Northeast: "from-purple-500/20 to-violet-500/10",
    Midwest: "from-amber-500/20 to-yellow-500/10",
  };

  return (
    <div className="space-y-4">
      {/* Info strip */}
      <div
        className={`rounded-xl p-4 bg-gradient-to-r ${regionColors[state.region] ?? "from-secondary/20 to-secondary/10"} border border-border/50`}
      >
        <div className="flex flex-wrap items-center gap-4 text-sm font-sans">
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-secondary" weight="fill" />
            <span className="text-muted-foreground">Capital:</span>
            <span className="font-semibold text-foreground">
              {state.capital}
            </span>
          </div>
          <div className="w-px h-4 bg-border shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Region:</span>
            <span className="font-semibold text-foreground">
              {state.region}
            </span>
          </div>
          <div className="w-px h-4 bg-border shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Area:</span>
            <span className="font-semibold text-foreground font-mono">
              {(state.areaKm2 / 1000).toFixed(0)}K km²
            </span>
          </div>
          <div className="w-px h-4 bg-border shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Statehood:</span>
            <span className="font-semibold text-foreground font-mono">
              {state.statehood}
            </span>
          </div>
        </div>
      </div>

      {/* Embedded Google Map */}
      <div
        className="relative rounded-xl overflow-hidden border border-border shadow-lg"
        style={{ height: 420 }}
      >
        {/* Google's map only when asked, as on every other Map tab: loading it sends the reader's IP address to Google. */}
        <GoogleMap title={`${state.name} map`} src={mapSrc} allowFullScreen />
      </div>

      {/* Neighboring info */}
      <div className="modal-tile rounded-xl p-4">
        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider mb-3">
          Location Facts
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
              Abbreviation
            </p>
            <p className="text-lg font-bold font-mono text-foreground">
              {state.abbreviation}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
              Population Density
            </p>
            <p className="text-lg font-bold font-mono text-foreground">
              {figureText((state.population / state.areaKm2).toFixed(1))}
              <span className="text-xs font-normal text-muted-foreground ml-0.5">
                /km²
              </span>
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground font-sans uppercase tracking-wider mb-0.5">
              US Region
            </p>
            <span
              className={`inline-block text-xs font-sans px-2 py-0.5 rounded-full border ${
                state.region === "West"
                  ? "text-blue-400 border-blue-500/40 bg-blue-500/10"
                  : state.region === "South"
                    ? "text-green-400 border-green-500/40 bg-green-500/10"
                    : state.region === "Northeast"
                      ? "text-purple-400 border-purple-500/40 bg-purple-500/10"
                      : "text-amber-400 border-amber-500/40 bg-amber-500/10"
              }`}
            >
              {state.region}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
type ModalTab = "overview" | "pay" | "map" | "laws" | "politics" | "history";

/** One of a state's office-holders, as a tile of its window names them. */
type Holder = { kind: "governor" | "senator" | "representative"; name: string; district?: string };

/** The country's religions, in a state's window: no survey of religion by state is held, and the panel says whose they are. */
const CurrentStatus = lazy(() => import("../components/CurrentStatus"));
const PeoplePanel = lazy(() => import("../components/PeoplePanel"));
/** What each job pays in the state, by BLS: the Jobs & pay tab. */
const PayByJob = lazy(() => import("../components/PayByJob"));
/** What things cost in the state against the nation, by BEA: at the head of the same tab. */
const StatePrices = lazy(() => import("../components/CostOfLiving").then((m) => ({ default: m.StatePrices })));
/** What electricity and fuel cost in the state, by EIA: in the same tab. */
const StateEnergy = lazy(() => import("../components/EnergyPrices").then((m) => ({ default: m.StateEnergy })));
/** What federal agencies award to recipients in the state, read live from USAspending.gov: in the Politics tab. */
const FederalMoney = lazy(() => import("../components/FederalMoney"));
/** The state's house prices over the years, by FHFA: in the Pay & prices tab. */
const StateHousing = lazy(() => import("../components/HousingCosts").then((m) => ({ default: m.StateHousing })));
/** What is illegal and legal in the United States, as the UK Foreign Office's travel advice tells it: under a state's own list. */

function StateModal({
  state,
  onClose,
  onOfficial,
}: {
  state: USState;
  onClose: () => void;
  /** Opens one of its office-holders in the page's list of elected officials. */
  onOfficial?: (who: Holder) => void;
}) {
  /* What makes a tile of an office-holder a way through to that person in the list: a press, or Enter or Space on it. */
  const opens = (who: Holder) =>
    onOfficial
      ? {
          role: "button" as const,
          tabIndex: 0,
          title: `Open ${who.name} in the list of elected officials`,
          onClick: () => onOfficial(who),
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            onOfficial(who);
          },
        }
      : {};
  const pressable = onOfficial ? " cursor-pointer transition-colors hover:border-secondary/40" : "";
  const [activeTab, setActiveTab] = useState<ModalTab>("overview");
  // Its history, saved on the site, read as the window opens: the History tab has it when pressed.
  useEffect(() => preloadStory(storyKey.place(`US-${state.id.toUpperCase()}`)), [state.id]);
  // Counted in this browser only, for the banners of the places the reader opens most (lib/sponsorPlaces).
  useEffect(() => notePlaceOpened(`s:${state.id}`), [state.id]);
  const [isExpanded, setIsExpanded] = useState(false);
  const watch = useWatchlist();
  const navigate = useNavigate();
  /* The 2026 elections' calls, as asked: who each seat goes to, beside who holds it now. */
  const calls = useCalls();
  const st = state.abbreviation;
  const senateCall = calls?.senate[st];
  const senateUp = senateCall ? senateSeatUp(st, Boolean(senateCall.special)) : null;
  const houseCalls = calls?.house[st] ?? {};
  /** A House seat's number from its label ("TX-7"); an at-large seat is the first. */
  const seatOf = (district: string) => (/(\d+)\s*$/.test(district) ? +district.match(/(\d+)\s*$/)![1] : 1);

  React.useEffect(() => {
    setActiveTab("overview");
  }, [state.id]);

  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) onClose();
    };
    document.addEventListener("keydown", handler);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const tabs: { id: ModalTab; label: string; icon: React.ReactNode }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: <ListBullets size={13} weight="bold" />,
    },
    { id: "pay", label: "Pay & prices", icon: <Briefcase size={13} weight="fill" /> },
    { id: "politics", label: "Politics", icon: <Flag size={13} weight="fill" /> },
    { id: "laws", label: "Laws", icon: <Scales size={13} weight="fill" /> },
    { id: "history", label: "History", icon: <Scroll size={13} weight="fill" /> },
    { id: "map", label: "Map", icon: <MapTrifold size={13} weight="fill" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${isExpanded ? "max-w-full max-h-full m-0" : "max-w-2xl max-h-[90vh]"}`}
      >
        <div className="p-6">
          {/* Header */}
          {/* Its name, where it is and the window's buttons: one bar above the flag, in sight as the window is scrolled - the same in every place's window. */}
          <WindowTitle title={state.name} where={state.capital} time={<LocalTime of={{ kind: "region", cc: "US", name: state.name, at: `${state.capital}, the state capital` }} />}>
            <button
              onClick={() => void watch.toggle("state", state.id)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-pressed={watch.isWatched("state", state.id)}
              aria-label={watch.isWatched("state", state.id) ? `Unfollow ${state.name}` : `Follow ${state.name}`}
              title={watch.isWatched("state", state.id) ? "Stop following" : "Keep this state at the top of the page"}
            >
              <Star
                size={18}
                weight={watch.isWatched("state", state.id) ? "fill" : "regular"}
                className={watch.isWatched("state", state.id) ? "text-amber-500" : undefined}
              />
            </button>
            {/* As in a country's window: to the maps page, with this state filled in on both maps. */}
            <button
              onClick={() => navigate(`/dashboard/maps?state=${state.abbreviation}`)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={`Show ${state.name} on the map`}
              title="Show on map"
            >
              <MapTrifold size={18} />
            </button>
            {/* The place's buttons before this rule, the window's after it: the same order in every window. */}
            <span aria-hidden className="w-px h-5 bg-border mx-0.5 shrink-0" />
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={
                isExpanded ? "Collapse modal" : "Expand modal to full screen"
              }
              title={isExpanded ? "Collapse" : "Expand to full screen"}
            >
              {isExpanded ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </WindowTitle>

          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-4">
              <div className="w-20 h-14 rounded-xl overflow-hidden shrink-0 border border-border shadow-md relative bg-muted">
                <img
                  src={`https://flagcdn.com/w160/us-${state.id}.png`}
                  alt={`${state.name} flag`}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const t = e.currentTarget;
                    t.onerror = null;
                    t.style.display = "none";
                    const fb = t.nextElementSibling as HTMLElement | null;
                    if (fb) fb.style.display = "flex";
                  }}
                />
                <div className="absolute inset-0 bg-gradient-1 items-center justify-center hidden">
                  <span className="text-lg font-bold font-mono text-primary-foreground">
                    {state.abbreviation}
                  </span>
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className={CHIP_TEXT}>{state.region} Region</span>
                  <span
                    className={`text-xs border px-2 py-0.5 rounded-full font-sans ${partyColor[state.party]}`}
                  >
                    {state.party}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Through to the country the state is part of: its profile, its economy, its leaders, and the state's place on the map. */}
          <SeeAlso code="US" name="United States" omit={["cities", "states"]} mapTo={`/dashboard/maps?state=${state.abbreviation}`} />

          {/* Tab bar */}
          <div className="flex items-center gap-1 mb-5 bg-muted/60 rounded-xl p-1 border border-border/60 overflow-x-auto modal-tabs">
            {tabs.map((tab) => (
              <button
                aria-pressed={activeTab === tab.id}
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium font-sans whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-card text-foreground shadow-sm border border-border/60"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab: Pay & prices - what things cost in the state, by BEA, what electricity and fuel cost, by EIA, and what each job pays, by BLS's survey of employers. */}
          {activeTab === "pay" && (
            <div className="mt-4 space-y-4">
              <Suspense fallback={<p className="text-[11px] font-sans text-muted-foreground">Loading what things cost and what each job pays…</p>}>
                <StatePrices abbr={state.abbreviation} name={state.name} />
                <StateHousing abbr={state.abbreviation} name={state.name} />
                <StateEnergy abbr={state.abbreviation} name={state.name} />
                <PayByJob scope={{ kind: "state", abbr: state.abbreviation }} place={state.name} />
              </Suspense>
            </div>
          )}

          {/* Tab: Map */}
          {activeTab === "map" && <StateMapTab state={state} />}

          {/* Tab: Laws */}
          {activeTab === "laws" && <StateLawsTab state={state} />}

          {/* Tab: Politics - the parties holding the state's offices, when each office is next filled and where it
              announces its events, and what is being reported about the state now. They stood at the foot of the overview. */}
          {activeTab === "politics" && (
            <>
              <StateParties state={state} />
              <StateDates state={state} />
              <div className="mt-4">
                <Suspense fallback={<p className="text-[11px] font-sans text-muted-foreground">Loading federal money…</p>}>
                  <FederalMoney scope={{ kind: "state", abbr: state.abbreviation, name: state.name }} />
                </Suspense>
              </div>
              {/* What official bodies have published about it lately, then what outlets are reporting about it. */}
              <PlaceEvents tag={`s:${state.id}`} name={state.name} className="mt-4" />
              <PlaceTopics tag={`s:${state.id}`} name={state.name} className="mt-4" />
            </>
          )}

          {/* Tab: News */}
          {activeTab === "history" && <HistoryPanel code={`US-${state.id.toUpperCase()}`} name={state.name} />}

          {/* Tab: Overview */}
          {
            activeTab === "overview" && (
              <>
                {/* The state as the site's maps draw it, with the places listed inside it: the map every window of a place opens on. */}
                <StateOutline name={state.name} />

                {/* ── CURRENT STATUS: what a reader who picks the state should know of it now: a drop-down below the map, as asked. ── */}
                <Suspense fallback={<div className="modal-tile rounded-lg mb-4 h-[4.25rem]" aria-hidden />}>
                  <CurrentStatus key={state.id} of={{ kind: "state", state }} name={state.name} className="mb-4" />
                </Suspense>

                {/* Key Stats — organized by category */}

                {/* ── ECONOMIC ── */}
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold font-sans text-muted-foreground uppercase tracking-widest">
                      <Mark>📊</Mark> Economic
                    </span>
                    <div className="flex-1 h-px bg-border/60" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <StatCard
                      label="GDP"
                      value={`$${state.gdp >= 1000 ? (state.gdp / 1000).toFixed(1) + "T" : state.gdp + "B"}`}
                      sub="billions USD"
                    />
                    <StatCard
                      label="GDP Per Capita"
                      value={`$${Math.round((state.gdp * 1e9) / state.population).toLocaleString()}`}
                      sub="est. per person"
                    />
                    <StatCard
                      label="Median Income"
                      value={`$${state.medianIncome.toLocaleString()}`}
                      sub="household"
                    />
                    <StatCard
                      label="Min Wage"
                      value={
                        state.minimumWage != null
                          ? state.minimumWage <= 7.25
                            ? "$7.25"
                            : `$${state.minimumWage.toFixed(2)}`
                          : "Fed. min"
                      }
                      sub="per hour"
                    />
                  </div>
                </div>

                {/* ── GOVERNANCE & GEOGRAPHY ── */}
                <div className="mb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold font-sans text-muted-foreground uppercase tracking-widest">
                      <Mark>🏛️</Mark> Governance &amp; Geography
                    </span>
                    <div className="flex-1 h-px bg-border/60" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <StatCard
                      label="Statehood"
                      value={`${state.statehood}`}
                      sub={`${new Date().getFullYear() - state.statehood} yrs ago`}
                    />
                    <StatCard
                      label="Governor"
                      value={state.governor}
                      sub={`${state.party}, since ${STATE_INDICATORS[state.id]?.governor.since.slice(0, 4) ?? ""}`}
                    />
                    <StatCard
                      label="House Seats"
                      value={`${state.houseSeats}`}
                      sub="2020 apportionment"
                    />
                    <StatCard
                      label="Region"
                      value={state.region}
                      sub="US region"
                    />
                  </div>
                </div>

                <WindowGroup title="People & society">
                  {/* 6 Charts */}
                  <DemographicsCharts state={state} />

                  {/* The languages its people speak at home: the state's own, from the Census Bureau. */}
                  <StatePeoplePanel stateId={state.id} name={state.name} parts={["languages"]} className="mt-4" />
                  {/* Religion: the country's, said to be - the Census Bureau does not ask it, and no survey of it by state is held. */}
                  <Suspense fallback={null}>
                    <PeoplePanel code="US" country="United States" place={state.name} parts={["religions"]} className="mt-4" />
                  </Suspense>
                </WindowGroup>

                <WindowGroup title="Money & work">
                  {/* Taxes and incomes. A "Quality of Living Score" sat beside
                      this; it was a composite with no stated source and is gone. */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-0 items-stretch">
                    <TaxCard
                      incomeTax={state.stateTaxRate}
                      salesTax={state.salesTaxRate}
                      minimumWage={state.minimumWage}
                      averageIncome={state.averageIncome}
                      incomeSub={[STATE_INDICATORS[state.id]?.stateTaxRate.note ?? "top marginal rate", state.figureYears?.stateTaxRate].filter(Boolean).join(" · ")}
                      salesSub={[STATE_INDICATORS[state.id]?.salesTaxRate.note ?? "local taxes not included", state.figureYears?.salesTaxRate].filter(Boolean).join(" · ")}
                    />
                  </div>
                  <SourceLink
                    sources={[...SRC_BEA, ...SRC_BLS, ...(STATE_TAX_SOURCES[state.id] ? [STATE_TAX_SOURCES[state.id].income, STATE_TAX_SOURCES[state.id].sales] : []), STATE_SOURCES.dol]}
                    className="mb-4"
                  />

                  {/* What the state itself collects in tax, and of what kinds: the Census Bureau's survey of state government finances. */}
                  <StateTaxPanel stateId={state.id} name={state.name} className="mt-4" />

                  {/* How its households' income is shared: the state's own, from the Census Bureau. */}
                  <StatePeoplePanel stateId={state.id} name={state.name} parts={["income"]} className="mt-4" />

                  {/* Housing Panel */}
                  <HousingPanel state={state} />
                </WindowGroup>

                <WindowGroup title="Safety & justice">
                  {/* Incarceration (BJS). This section also showed a homelessness
                      rate and a "crime rate" breakdown that multiplied one
                      unsourced crime index by fixed factors to make assault,
                      robbery, burglary, theft, auto and fraud figures - none of
                      them measured. Both are gone; see build-states.cjs. */}
                  {(() => {
                    const inc = STATE_INDICATORS[state.id]?.incarcerationRate;
                    if (!inc) return null;
                    return (
                      <div className="modal-tile rounded-xl p-4 mt-4 border border-border/50">
                        <p className="text-xs font-bold font-sans text-foreground uppercase tracking-widest mb-3">
                          Imprisonment Rate
                        </p>
                        <FigureRow label="Sentenced prisoners under state jurisdiction" value={`${inc.v}`} sub={`per 100,000 residents · end of ${inc.y}`} />
                        {inc.note && <ChartNote className="mt-2">BJS note: {inc.note}</ChartNote>}
                        <SourceLink sources={[STATE_SOURCES.bjs]} className="mt-3" />
                      </div>
                    );
                  })()}
                </WindowGroup>

                <WindowGroup title="Education">
                  {/* Education Panel */}
                  <StateEducationPanel state={state} />
                </WindowGroup>

                <WindowGroup title="Getting around">
                  {/* Transportation Panel */}
                  <TransportationPanel state={state} />
                </WindowGroup>

                <WindowGroup title="Government & representatives">
                  {/* Governor / Statehood */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    <div className={`modal-tile rounded-lg p-4${pressable}`} {...opens({ kind: "governor", name: state.governor })}>
                      <p className="text-xs text-muted-foreground font-sans mb-1">
                        Governor
                      </p>
                      <p className="text-sm font-semibold font-sans text-foreground">
                        {state.governor}
                      </p>
                      <p
                        className={`text-xs mt-1 font-sans ${state.party === "Democrat" ? "text-secondary" : "text-red-400"}`}
                      >
                        {state.party}
                      </p>
                      {calls?.governor[st] && <ElectedLine call={calls.governor[st]} holder={state.governor} when="takes office when the new term begins" />}
                    </div>
                    <div className="modal-tile rounded-lg p-4">
                      <p className="text-xs text-muted-foreground font-sans mb-1">
                        Statehood
                      </p>
                      <p className="text-sm font-semibold font-sans text-foreground">
                        Since {state.statehood}
                      </p>
                      <p className="text-xs text-muted-foreground font-sans mt-1">
                        {new Date().getFullYear() - state.statehood} years as a
                        state
                      </p>
                    </div>
                  </div>

                  {/* Senators */}
                  {state.senators && state.senators.length > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center gap-2 mb-2">
                        <UserCircle
                          size={14}
                          weight="fill"
                          className="text-secondary"
                        />
                        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider">
                          US Senators
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {state.senators.map((sen, i) => (
                          <div
                            key={i}
                            className={`modal-tile rounded-lg p-3 flex items-start justify-between gap-2${pressable}`}
                            {...opens({ kind: "senator", name: sen.name })}
                          >
                            <div>
                              <p className="text-sm font-semibold font-sans text-foreground">
                                {sen.name}
                              </p>
                              <p
                                className={`text-xs font-sans mt-0.5 ${sen.party === "Democrat" ? "text-secondary" : sen.party === "Republican" ? "text-red-400" : "text-yellow-400"}`}
                              >
                                {sen.party}
                              </p>
                              {/* The seat that was up: the class 2 seat, or the one a special election filled. */}
                              {senateCall && senateUp && samePerson(sen.name, senateUp) && (
                                <ElectedLine call={senateCall} holder={sen.name} when={senateCall.special ? "takes office once the state certifies the result" : "takes office 3 Jan 2027"} />
                              )}
                            </div>
                            <span className="text-[10px] font-mono bg-card border border-border rounded px-1.5 py-0.5 text-muted-foreground shrink-0">
                              Term ends {sen.termEnd}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* House Representatives */}
                  {state.representatives && state.representatives.length > 0 && (
                    <div className="mt-4">
                      <div className="flex items-center gap-2 mb-2">
                        <Gavel size={14} weight="fill" className="text-warning" />
                        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider">
                          House Representatives
                          <span className="ml-2 text-muted-foreground normal-case font-normal">
                            ({state.houseSeats} seat
                            {state.houseSeats !== 1 ? "s" : ""})
                          </span>
                        </p>
                      </div>
                      {calls && (
                        <p className="text-[10px] font-sans text-muted-foreground leading-snug mb-2">
                          Elected 3 November 2026, as news organisations called it and Wikipedia records it - shown only where its two records agree: {Object.keys(houseCalls).length} of {state.houseSeats} seat{state.houseSeats !== 1 ? "s" : ""} so far
                          {Object.keys(houseCalls).length < state.houseSeats ? ", the rest not yet" : ""}. Those elected take their seats on 3 January 2027.
                        </p>
                      )}
                      {/* A list that scrolls in its box: focusable, so the keyboard's arrows can scroll it too (WCAG 2.1.1). */}
                      <div
                        tabIndex={0}
                        role="region"
                        aria-label={`${state.name}'s members of the House`}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1"
                      >
                        {state.representatives.map((rep, i) => (
                          <div
                            key={i}
                            className={`modal-tile rounded-lg px-3 py-2 flex items-center justify-between gap-2${pressable}`}
                            {...opens({ kind: "representative", name: rep.name, district: rep.district })}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold font-sans text-foreground truncate">
                                {rep.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground font-sans">
                                {rep.district}
                              </p>
                              {houseCalls[String(seatOf(rep.district))] && <ElectedLine call={houseCalls[String(seatOf(rep.district))]} holder={rep.name} when="from 3 Jan 2027" />}
                            </div>
                            <span
                              className={`text-[10px] font-mono shrink-0 px-1.5 py-0.5 rounded border ${rep.party === "Democrat" ? "border-secondary/40 text-secondary bg-secondary/10" : rep.party === "Republican" ? "border-red-500/40 text-red-400 bg-red-500/10" : "border-yellow-500/40 text-yellow-400 bg-yellow-500/10"}`}
                            >
                              {rep.party === "Democrat"
                                ? "D"
                                : rep.party === "Republican"
                                  ? "R"
                                  : "I"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {onOfficial && <p className="text-[10px] font-sans text-muted-foreground leading-snug mt-2">Press a governor, a senator or a representative to open them in the list of elected officials on this page, with their education, career and own site.</p>}
                  <SourceLink sources={SRC_CONGRESS} className="mt-3" />
                </WindowGroup>

                {/* Each of its figures beside the average of the fifty states, with how each is measured: at the foot of the window, as asked. */}
                <div className="mt-4">
                  <AgainstAverage rows={stateAverageRows(state.id)} peers={STATE_PEERS} color="#3b82f6" />
                </div>
              </>
            ) /* end overview tab */
          }
        </div>
      </div>
    </div>
  );
}

// ─── Election Countdown ──────────────────────────────────────────────────────
/** Days, hours, minutes and seconds to a date, ticking. */
function useCountdown(target: Date) {
  const at = target.getTime();
  const [diff, setDiff] = useState(at - Date.now());

  useEffect(() => {
    setDiff(at - Date.now());
    const id = setInterval(() => setDiff(at - Date.now()), 1000);
    return () => clearInterval(id);
  }, [at]);

  const totalSecs = Math.max(0, Math.floor(diff / 1000));
  const days = Math.floor(totalSecs / 86400);
  const hours = Math.floor((totalSecs % 86400) / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  return { days, hours, mins, secs };
}

// ─── A state's dates ─────────────────────────────────────────────────────────

/** "3 January 2027" from "2027-01-03". */
const dayOf = (iso: string) => civicDay(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
/** The day a seat in Congress is filled by election: the November before a term that ends on 3 January; for a seat held by appointment, the day the appointment runs to. */
const ballotDay = (termEnd: string) => (termEnd.endsWith("-01-03") ? electionDay(+termEnd.slice(0, 4) - 1) : new Date(+termEnd.slice(0, 4), +termEnd.slice(5, 7) - 1, +termEnd.slice(8, 10)));
const inDays = (d: Date) => {
  const n = daysUntil(d);
  return n === 0 ? "today" : `in ${n.toLocaleString("en-US")} day${n === 1 ? "" : "s"}`;
};

/** The parties in the order they are drawn, each with the colour the page gives it everywhere. */
const PARTY_ORDER = ["Democrat", "Republican", "Independent"] as const;

/**
 * The parties in a state: who holds its governorship and its seats in
 * Congress, and how it voted for president. Every figure is counted from the
 * offices the page already lists (stateOffices.ts) or is the published vote
 * share; no party is described, only counted.
 */
function StateParties({ state }: { state: USState }) {
  const o = STATE_OFFICES[state.id];
  if (!o) return null;
  const y = state.figureYears ?? {};
  const count = (people: { party: string }[]) => PARTY_ORDER.map((p) => ({ party: p, n: people.filter((x) => x.party === p).length })).filter((x) => x.n > 0);
  const seats = (people: { party: string }[], unit: string) =>
    count(people).map((x) => ({ label: x.party, value: x.n, text: `${x.n} ${unit}${x.n === 1 ? "" : "s"}`, color: partyFill(x.party) }));
  return (
    <div className="mt-5">
      <div className="flex items-center gap-2 mb-2">
        <UserCircle size={14} weight="fill" className="text-secondary" />
        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider">Parties</p>
      </div>
      <div className="modal-tile rounded-lg p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          {/* The governor across the top; the seats in the House and the vote for president side by side under it, as asked. */}
          <div className="sm:col-span-2">
            <ChartTitle>Governor</ChartTitle>
            <p className="text-[12px] font-sans font-semibold text-foreground">{state.governor}</p>
            <p className="text-[11px] font-mono text-muted-foreground mt-0.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: partyFill(state.party) }} aria-hidden />
              {state.party} · term ends {o.governor.termEnds}
            </p>
          </div>
          {/* The state's US Senate seats by party stood here; taken off, as asked. */}
          <div>
            <ChartTitle>US House · {o.representatives.length} seat{o.representatives.length === 1 ? "" : "s"}</ChartTitle>
            <PartsBar label={`${state.name}'s seats in the US House by party`} columns={3} parts={seats(o.representatives, "seat")} />
          </div>
          <div>
            <ChartTitle>The vote for president · % · {y.voterShare}</ChartTitle>
            <PartsBar label={`The vote for president in ${state.name}, ${y.voterShare}`} columns={3} parts={state.voterShare.map((v) => ({ label: v.party, value: v.pct, text: `${v.pct}%`, color: partyFill(v.party) }))} />
          </div>
        </div>
        <ChartNote className="mt-3">
          Counted from the members and the governor listed above, each in the party they sit for; the vote is the state's share for each party's candidate. The
          state legislature's own make-up is not held here.
        </ChartNote>
        <SourceLink sources={[{ label: STATE_OFFICES_SOURCES.congress.label, url: STATE_OFFICES_SOURCES.congress.url }, STATE_SOURCES.governors]} className="mt-2" />
      </div>
    </div>
  );
}

/**
 * At the foot of a state's window: when each of its elected offices is next
 * filled, the national dates ahead, and where each office announces its own
 * events.
 *
 * The term ends are the published ones (stateOffices.ts); the election days
 * follow from federal law (lib/usCivicDates.ts). No body publishes a calendar
 * of town halls or of officials' public events, so none is shown: the section
 * says so and links to each office's own site.
 */
function StateDates({ state }: { state: USState }) {
  const o = STATE_OFFICES[state.id];
  const national = React.useMemo(() => upcomingCivicDates().slice(0, 5), []);
  const [allReps, setAllReps] = useState(false);
  if (!o) return null;
  const today = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime();
  const houseEnd = o.representatives[0]?.termEnd;
  const rows: { key: string; office: string; who: string; term: string; next: string; url?: string }[] = [
    ...o.senators.map((sen) => {
      const ballot = ballotDay(sen.termEnd);
      const appointed = !sen.termEnd.endsWith("-01-03");
      return {
        key: sen.name,
        office: "US Senate",
        who: `${sen.name} · ${sen.party}`,
        term: appointed ? `Holds the seat by appointment until ${dayOf(sen.termEnd)}` : `Term ends ${dayOf(sen.termEnd)}`,
        next: ballot.getTime() >= today ? `On the ballot ${civicDay(ballot)}, ${inDays(ballot)}` : `Filled at the election of ${civicDay(ballot)}`,
        url: sen.url,
      };
    }),
    {
      key: "governor",
      office: "Governor",
      who: state.governor,
      term: `Term ends ${o.governor.termEnds}`,
      next: "The state's own constitution sets the election; see the governor's page.",
      url: o.governor.nga,
    },
    ...(houseEnd
      ? [
          {
            key: "house",
            office: "US House",
            who: `All ${o.representatives.length} seat${o.representatives.length === 1 ? "" : "s"}`,
            term: `Terms end ${dayOf(houseEnd)}`,
            next: ballotDay(houseEnd).getTime() >= today ? `On the ballot ${civicDay(ballotDay(houseEnd))}, ${inDays(ballotDay(houseEnd))}` : `Filled at the election of ${civicDay(ballotDay(houseEnd))}`,
          },
        ]
      : []),
  ];
  const reps = allReps ? o.representatives : o.representatives.slice(0, 8);
  const chip = "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium font-sans border border-border text-foreground hover:bg-muted/60 transition-colors";
  return (
    <div className="mt-5">
      <div className="flex items-center gap-2 mb-2">
        <Timer size={14} weight="fill" className="text-secondary" />
        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider">Dates &amp; elections</p>
      </div>

      {/* When each office is next filled */}
      <div className="modal-tile rounded-lg p-4">
        <ChartTitle>When each of {state.name}'s offices is next filled</ChartTitle>
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-1 sm:grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,1.3fr)] gap-x-3 gap-y-0.5 py-2 border-b border-border last:border-b-0">
              <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{r.office}</span>
              <span className="text-[12px] font-sans font-semibold text-foreground min-w-0">
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-secondary transition-colors">
                    {r.who}
                  </a>
                ) : (
                  r.who
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-mono text-foreground">{r.term}</span>
                <span className="block text-[10px] font-sans text-muted-foreground leading-snug">{r.next}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* The national dates ahead */}
      <div className="modal-tile rounded-lg p-4 mt-3">
        <ChartTitle>National dates ahead · each set by the law beside it</ChartTitle>
        <ul className="flex flex-col">
          {national.map((d) => (
            <li key={d.id} className="flex items-baseline justify-between gap-3 py-1.5 border-b border-border last:border-b-0" title={d.what}>
              <span className="min-w-0">
                <span className="block text-[11px] font-sans font-semibold text-foreground">{d.short}</span>
                <span className="block text-[10px] font-sans text-muted-foreground leading-snug">{d.what}</span>
              </span>
              <span className="text-right shrink-0">
                <span className="block text-[11px] font-mono font-semibold text-foreground">{civicDay(d.date)}</span>
                <span className="block text-[10px] font-mono text-muted-foreground">
                  {inDays(d.date)} ·{" "}
                  <a href={d.law.url} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-foreground">
                    {d.law.label}
                  </a>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Town halls and public events */}
      <div className="modal-tile rounded-lg p-4 mt-3">
        <ChartTitle>Town halls and public events</ChartTitle>
        <p className="text-[11px] font-sans text-muted-foreground leading-relaxed mb-2.5">
          No body publishes one calendar of town halls or of officials' public events, so no dates are shown here. Each office announces its own: these are
          the official sites of {state.name}'s senators, its governor and its members of the House. Mayors and councils announce theirs on each city's own
          site; the site keeps no list of them.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {o.senators
            .filter((x) => x.url)
            .map((x) => (
              <a key={x.name} href={x.url} target="_blank" rel="noopener noreferrer" className={chip} title={`${x.name}'s official Senate site`}>
                <span className="text-[9px] font-mono text-muted-foreground">SENATE</span>
                {x.name}
              </a>
            ))}
          {o.governor.nga && (
            <a href={o.governor.nga} target="_blank" rel="noopener noreferrer" className={chip} title={`The National Governors Association's page for ${state.governor}, with the governor's own site`}>
              <span className="text-[9px] font-mono text-muted-foreground">GOVERNOR</span>
              {state.governor}
            </a>
          )}
          {reps
            .filter((x) => x.url)
            .map((x) => (
              <a key={x.district} href={x.url} target="_blank" rel="noopener noreferrer" className={chip} title={`${x.name}'s official House site`}>
                <span className="text-[9px] font-mono text-muted-foreground">
                  {state.abbreviation}-{x.district === "At Large" ? "AL" : x.district}
                </span>
                {x.name}
              </a>
            ))}
          {o.representatives.length > 8 && (
            <button type="button" onClick={() => setAllReps((v) => !v)} className={`${chip} cursor-pointer text-secondary`} aria-expanded={allReps}>
              {allReps ? "Show fewer" : `All ${o.representatives.length} members of the House`}
            </button>
          )}
        </div>
      </div>

      <SourceLink
        sources={[
          { label: STATE_OFFICES_SOURCES.congress.label, url: STATE_OFFICES_SOURCES.congress.url },
          { label: STATE_OFFICES_SOURCES.governors.label, url: STATE_OFFICES_SOURCES.governors.url },
        ]}
        className="mt-3"
      />
    </div>
  );
}

// ─── National Stats Banner ────────────────────────────────────────────────────
// ─── National snapshot ────────────────────────────────────────────────────────
/**
 * Where the extremes of the fifty sit, laid out like the countries page's
 * International Snapshot: eight two-line tiles, four across, each naming the
 * state and the year its figure is for.
 *
 * This replaced six figures typed into the JSX — "California — 39.5M",
 * "New Jersey — $100K" — which stayed whatever they were on the day they were
 * written, carried no year, and cited BEA for all six whatever they were. They
 * are now read from stateIndicators.ts, the same built figures the state
 * modals show, and each tile cites the body its measure comes from. Area and
 * statehood order went: neither is a statistic this page sources.
 *
 * A tie at the extreme is shown as a tie. BLS rounds unemployment to a tenth
 * of a point, so two states sharing the lowest rate is ordinary, and naming
 * only one would be arbitrary.
 */
type StateSnapSpec = {
  label: string;
  get: (f: (typeof STATE_INDICATORS)[string]) => { v: number; y: string } | undefined;
  best: "max" | "min";
  fmt: (v: number) => string;
  source: { label: string; url: string };
};

const STATE_SNAPSHOT: StateSnapSpec[] = [
  {
    label: "Most populous",
    get: (f) => f.population,
    best: "max",
    fmt: (v) => `${(v / 1e6).toFixed(1)}M`,
    source: STATE_SOURCES.population,
  },
  {
    label: "Largest economy",
    get: (f) => f.gdp,
    best: "max",
    fmt: (v) => (v >= 1000 ? `$${(v / 1000).toFixed(2)}T` : `$${Math.round(v)}B`),
    source: STATE_SOURCES.bea,
  },
  {
    label: "Top income per person",
    get: (f) => f.averageIncome,
    best: "max",
    fmt: (v) => `$${Math.round(v).toLocaleString()}`,
    source: STATE_SOURCES.bea,
  },
  {
    label: "Top median household income",
    get: (f) => f.medianIncome,
    best: "max",
    fmt: (v) => `$${Math.round(v).toLocaleString()}`,
    source: STATE_SOURCES.acs,
  },
  {
    label: "Lowest unemployment",
    get: (f) => f.unemploymentRate,
    best: "min",
    fmt: (v) => `${v.toFixed(1)}%`,
    source: STATE_SOURCES.bls,
  },
  {
    label: "Lowest poverty rate",
    get: (f) => {
      const g = f.poverty.groups.find((x) => x.label === "Below poverty line");
      return g ? { v: g.pct, y: f.poverty.y } : undefined;
    },
    best: "min",
    fmt: (v) => `${v.toFixed(1)}%`,
    source: STATE_SOURCES.acs,
  },
  {
    label: "Most degree holders",
    get: (f) => ({ v: f.education.bachelorsOrHigherPct, y: f.education.y }),
    best: "max",
    fmt: (v) => `${v.toFixed(1)}%`,
    source: STATE_SOURCES.acs,
  },
  {
    label: "Lowest imprisonment",
    get: (f) => f.incarcerationRate,
    best: "min",
    fmt: (v) => `${Math.round(v)}/100k`,
    source: STATE_SOURCES.bjs,
  },
];

/** "August 2026" reads as "Aug 2026" in a tile; a bare year stays as it is. */
function shortPeriod(y: string): string {
  const m = /^([A-Za-z]+) (\d{4})$/.exec(y);
  return m ? `${m[1].slice(0, 3)} ${m[2]}` : y;
}

/** One accent per snapshot tile, as on the Countries page; the shared
 *  measures (population, economy, unemployment) use the same colours there. */
const STATE_SNAPSHOT_ACCENTS: Record<string, string> = {
  "Most populous": "#6f8fe0",
  "Largest economy": "#4fa37a",
  "Top income per person": "#c79232",
  "Top median household income": "#3fa9b5",
  "Lowest unemployment": "#c0773c",
  "Lowest poverty rate": "#d0677e",
  "Most degree holders": "#9a7ad6",
  "Lowest imprisonment": "#5a9e4b",
};

function StateSnapshot() {
  const picks = STATE_SNAPSHOT.map((spec) => {
    const rows = usStatesData
      .map((s) => {
        const f = STATE_INDICATORS[s.id];
        const fig = f ? spec.get(f) : undefined;
        return fig && Number.isFinite(fig.v) ? { s, fig } : null;
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length === 0) return null;
    const vals = rows.map((r) => r.fig.v);
    const target = spec.best === "max" ? Math.max(...vals) : Math.min(...vals);
    const winners = rows.filter((r) => r.fig.v === target);
    return { spec, winners, value: target, year: winners[0].fig.y };
  }).filter((p): p is NonNullable<typeof p> => p !== null);

  return (
    <div className="p-4">
      <div className="flex items-baseline justify-between gap-3 mb-2 flex-wrap">
        <p className="text-xs font-semibold font-sans text-foreground uppercase tracking-wider">
          National Snapshot
        </p>
        <p className="text-[10px] text-muted-foreground font-sans">
          Highest and lowest across the 50 states
        </p>
      </div>
      {/* Two or four across, never three: eight tiles divide into both, so
          the last row is always full. Four only from xl — state names run
          longer than country names (Massachusetts, Connecticut) and beside a
          six-figure income they truncated at sm widths. */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
        {picks.map(({ spec, winners, value, year }) => {
          const accent = STATE_SNAPSHOT_ACCENTS[spec.label] ?? "#8b8fa3";
          const ink = `color-mix(in srgb, ${accent} 62%, var(--color-foreground))`; // 62%, not 72%: at 72% the label was 4.1:1 on its tint, short of WCAG 1.4.3
          return (
          <div
            key={spec.label}
            className="rounded-lg px-2.5 py-2"
            style={{
              background: `color-mix(in srgb, ${accent} 12%, transparent)`,
              border: `1px solid color-mix(in srgb, ${accent} 38%, transparent)`,
              borderLeft: `3px solid ${accent}`,
            }}
          >
            <div className="flex items-baseline justify-between gap-1.5">
              <span className="text-[10px] font-sans font-medium truncate" style={{ color: ink }} title={spec.label}>
                {spec.label}
              </span>
              <span className="text-[9px] font-mono text-muted-foreground shrink-0">
                {shortPeriod(year)}
              </span>
            </div>
            {/* No flag, and the name is never cut short: it wraps if it must,
                and the grid stretches the rest of the row to match, so the
                tiles stay level. */}
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span
                className="text-[11px] font-semibold font-sans text-foreground leading-tight min-w-0 break-words"
                title={winners.map((w) => w.s.name).join(", ")}
              >
                {winners.length > 2
                  ? `${winners.length} states tie`
                  : winners.map((w) => w.s.name).join(" & ")}
              </span>
              <span className="text-xs font-bold font-mono shrink-0" style={{ color: ink }}>
                {figureText(spec.fmt(value))}
              </span>
            </div>
          </div>
          );
        })}
      </div>
      <SourceLink sources={picks.map((p) => p.spec.source)} className="mt-2" />
    </div>
  );
}

function USNationalBanner() {
  /* The dates the countdown can run to: the elections and changes of office ahead, each worked out from the law that
     fixes it. It opens on the next presidential election, as it always has; the others are a choice away. */
  const dates = React.useMemo(() => upcomingCivicDates(), []);
  const [pickedId, setPickedId] = useState(() => (dates.find((d) => d.id.startsWith("president-")) ?? dates[0]).id);
  const picked = dates.find((d) => d.id === pickedId) ?? dates[0];
  const [datesOpen, setDatesOpen] = useState(false);
  const { days, hours, mins, secs } = useCountdown(picked.date);

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden mb-8 shadow-lg">
      {/* Header */}
      <div className="relative overflow-hidden px-6 py-6 flex flex-wrap items-center justify-between gap-5 border-b border-border">
        {/* The site's blue hue — vivid in dark, softer in light; the headline banners carry the same */}
        <div className={`absolute inset-0 ${BLUE_HUE} pointer-events-none`} />
        {/* Subtle star/shine overlay */}
        <div
          className="absolute inset-0 opacity-[0.04] dark:opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px), radial-gradient(circle at 60% 80%, white 1px, transparent 1px)",
            backgroundSize: "120px 120px",
          }}
        />

        {/* Left: title + inline countdown */}
        <div className="relative flex items-center gap-4 flex-wrap">
          <div>
            <h2 className="text-2xl font-bold font-sans text-foreground tracking-tight leading-tight">
              United States of America
            </h2>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground font-sans">
                Federal Republic
              </span>
              <span className="w-1 h-1 rounded-full bg-border inline-block" />
              <span className="text-xs font-medium text-muted-foreground font-sans">
                50 States
              </span>
              <span className="w-1 h-1 rounded-full bg-border inline-block" />
              <span className="text-xs font-medium text-muted-foreground font-sans">
                Washington, D.C.
              </span>
            </div>
          </div>

          {/* Inline Election countdown */}
          <Popover.Root open={datesOpen} onOpenChange={setDatesOpen}>
          <Popover.Anchor asChild>
          <div className="flex items-center gap-3 bg-background/60 dark:bg-black/40 backdrop-blur-sm border border-border dark:border-white/10 rounded-2xl px-4 py-2.5 shadow-sm">
            <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-yellow-400/15 dark:bg-yellow-400/20 border border-yellow-400/30 shrink-0">
              <Timer
                size={14}
                className="text-yellow-500 dark:text-yellow-400"
                weight="fill"
              />
            </div>
            <div>
              {/* The date counted to, as a drop-down: the midterms, the presidential election and each change of office after them.
                  The list opens outside the countdown, in the site's glass, drawn above the page so the banner does not cut it off. */}
              <Popover.Trigger asChild>
              <button
                type="button"
                title="Choose the date the countdown runs to"
                className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground hover:text-foreground font-sans uppercase tracking-widest mb-1 transition-colors cursor-pointer"
              >
                {picked.short} · {picked.date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                <CaretDown size={10} weight="bold" className={`transition-transform ${datesOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content side="bottom" align="start" sideOffset={10} collisionPadding={12} className="dropdown-glass z-50 rounded-xl border p-1.5 w-[19rem] max-w-[calc(100vw-1.5rem)] animate-fade-in focus:outline-none">
                <ul id="us-civic-dates" role="listbox" aria-label="The date the countdown runs to" className="flex flex-col gap-0.5">
                  {dates.map((d) => (
                    <li key={d.id} role="option" aria-selected={d.id === picked.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setPickedId(d.id);
                          setDatesOpen(false);
                        }}
                        title={d.what}
                        className={`w-full text-left rounded-lg px-2 py-1.5 transition-colors cursor-pointer ${d.id === picked.id ? "bg-muted/70" : "hover:bg-muted/40"}`}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-[11px] font-sans font-semibold text-foreground">{d.short}</span>
                          <span className="text-[10px] font-mono text-muted-foreground shrink-0">{inDays(d.date)}</span>
                        </span>
                        <span className="block text-[10px] font-mono text-muted-foreground">
                          {civicDay(d.date)} · {d.law.label}
                        </span>
                      </button>
                    </li>
                  ))}
                  <li className="text-[9px] font-sans text-muted-foreground leading-snug px-2 pt-1.5">
                    Each day follows from the law named beside it. States set their own primaries, which are not here.
                  </li>
                </ul>
                </Popover.Content>
              </Popover.Portal>
              <div className="flex items-end gap-1">
                {[
                  { val: String(days).padStart(3, "0"), label: "days" },
                  { val: String(hours).padStart(2, "0"), label: "hrs" },
                  { val: String(mins).padStart(2, "0"), label: "min" },
                  { val: String(secs).padStart(2, "0"), label: "sec" },
                ].map(({ val, label }, i) => (
                  <span key={label} className="inline-flex items-end gap-1">
                    {i > 0 && (
                      <span className="text-muted-foreground/60 text-base mb-0.5 leading-none">
                        :
                      </span>
                    )}
                    <span className="flex flex-col items-center">
                      {/* Same figures as the dashboard's quarter tracker: the
                          display serif, with every digit boxed to a common
                          width so a per-second tick does not shift the row. */}
                      <span
                        className="text-lg text-yellow-500 dark:text-yellow-400 leading-none"
                        style={COUNTER_FIGURES}
                      >
                        <Figures value={val} />
                      </span>
                      <span className="text-[8px] text-muted-foreground uppercase tracking-wider mt-0.5">
                        {label}
                      </span>
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          </Popover.Anchor>
          </Popover.Root>
        </div>
      </div>

      {/* Bottom: snapshot, computed from the built state figures */}
      <StateSnapshot />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export function StatesPage() {
  const [search, setSearch] = useState("");
  const [regionFilter, setRegionFilter] = useState("All");
  const [partyFilter, setPartyFilter] = useState("All");
  const [sortBy, setSortBy] = useState<
    "population" | "gdp" | "medianIncome" | "unemploymentRate"
  >("gdp");
  const [modalState, setModalState] = useState<USState | null>(null);
  /** The official a tile of a state's window asked for: opened in the page's list of elected officials. */

  const {
    states: liveStates,
  } = useLiveData();
  const watch = useWatchlist();

  /* The summary figures, worked out from the state data rather than typed
     in: they had read "335M+", "CA · $4.1T" and "3.8%", which no longer
     matched the figures on the cards below them. */
  const summary = React.useMemo(() => {
    const pops = liveStates.filter((st) => has(st.population));
    const totalPop = pops.reduce((t, st) => t + st.population, 0);
    const biggest = liveStates.filter((st) => has(st.gdp)).sort((a, b) => b.gdp - a.gdp)[0];
    const rates = liveStates.filter((st) => has(st.unemploymentRate)).map((st) => st.unemploymentRate);
    const avg = rates.length ? rates.reduce((t, r) => t + r, 0) / rates.length : NaN;
    return {
      count: liveStates.length,
      totalPop,
      biggest,
      avgUnemployment: avg,
    };
  }, [liveStates]);

  // Deep-link: open entity from search bar via ?open=<id>. Read again at each move of the router (its key), so a link made
  // while the page is open - the bar of what is followed - opens its window too.
  const routeKey = useLocation().key;
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const openId = params.get("open");
    if (openId) {
      const found = liveStates.find((s) => s.id === openId);
      if (found) setModalState(found);
      // Clean URL without reloading
      const url = new URL(window.location.href);
      url.searchParams.delete("open");
      window.history.replaceState({}, "", url.toString());
    }
  }, [liveStates, routeKey]);

  const regions = ["All", "West", "South", "Northeast", "Midwest"];
  const parties = ["All", "Democrat", "Republican", "Independent"];

  const filtered = liveStates
    .filter((s) => {
      const matchSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.abbreviation.toLowerCase().includes(search.toLowerCase());
      const matchRegion = regionFilter === "All" || s.region === regionFilter;
      const matchParty = partyFilter === "All" || s.party === partyFilter;
      return matchSearch && matchRegion && matchParty;
    })
    .sort((a, b) => b[sortBy] - a[sortBy]);

  return (
    <div className="min-h-screen bg-background text-foreground animate-fade-in">
      <div className="px-6 py-8 max-w-screen-2xl mx-auto">
        {/* The page's name with the site's globe on its left, as every page has it, and named as the side menu names it. */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3">
            <SiteMark />
            US States
          </h1>
        </div>
        {/* Summary metrics: under the name, as on the Cities page */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "States Tracked",
              value: String(summary.count),
            },
            {
              label: "Population (50 states)",
              value: `${(summary.totalPop / 1e6).toFixed(1)}M`,
            },
            {
              label: "Largest Economy",
              value: summary.biggest
                ? `${summary.biggest.abbreviation} · ${usdFromBillions(summary.biggest.gdp)}`
                : "—",
            },
            {
              label: "Avg Unemployment",
              value: has(summary.avgUnemployment) ? `${summary.avgUnemployment.toFixed(1)}%` : "—",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-card border border-border rounded-lg p-4"
            >
              <p className="text-xs text-muted-foreground font-sans">
                {s.label}
              </p>
              <p className="text-base font-bold font-mono text-foreground">
                {figureText(s.value)}
              </p>
            </div>
          ))}
        </div>

        {/* US National Banner */}
        <USNationalBanner />

        {/* The places followed stood here on a bar of the page's own; the bar at the foot of every page (SavedBar, in the
            layout) holds them now, with every other kind followed, as asked. */}

        {/* The explorer of elected officials (OfficialsExplorer) stood here; it was taken off as asked - only the Dashboard
            keeps its explorer. */}

        {/* Unified Search + Filter Bar */}
        <FilterBar
          label="State filters"
          className="mb-5"
          search={{
            value: search,
            onChange: setSearch,
            placeholder: "Search states…",
          }}
        >
          {regions.map((r) => (
            <button
                aria-pressed={regionFilter === r}
              key={r}
              onClick={() => setRegionFilter(r)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 ${
                regionFilter === r
                  ? "chip-selected"
                  : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              {r}
            </button>
          ))}
          <div className="w-px h-5 bg-border shrink-0" />
          {parties.map((p) => (
            <button
                aria-pressed={partyFilter === p}
              key={p}
              onClick={() => setPartyFilter(p)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium font-sans border transition-colors cursor-pointer shrink-0 ${
                partyFilter === p
                  ? "chip-selected"
                  : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              {p}
            </button>
          ))}
          <div className="w-px h-5 bg-border shrink-0" />
          <FilterSelect label="Sort results" value={sortBy} onChange={(v) => setSortBy(v as any)} options={[{ value: "gdp", label: "Sort: GDP" }, { value: "population", label: "Sort: Population" }, { value: "medianIncome", label: "Sort: Median Income" }, { value: "unemploymentRate", label: "Sort: Unemployment" }]} />
        </FilterBar>

        {/* ── US headlines and dates to watch: national news, stories naming a state, elections, data releases ── */}
        <UpcomingStates />

        {modalState && (
          <StateModal
            state={modalState}
            onClose={() => setModalState(null)}
          />
        )}

        {/* State Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {filtered.map((state) => (
            <article
              key={state.id}
              onClick={() => setModalState(state)}
              // Lit in its flag's colour when pointed at, as asked: the state's own flag, read off it (subnationFlagColors), lifted where too dark to show.
              // The dimensions of the Countries page's cards at every width, with the side menu open or not, as asked: the same rows,
              // spaced as theirs are, and as tall as its content, as theirs is.
              className="cs-glow-card modal-tile relative isolate overflow-hidden rounded-xl p-5 cursor-pointer transition-all duration-200 hover:scale-[1.01] focus-within:ring-2 focus-within:ring-ring"
              style={{ "--glow": SUBNATION_FLAG_COLOR.US?.[state.name] ? seen(SUBNATION_FLAG_COLOR.US[state.name]) : undefined } as React.CSSProperties}
            >
              {/* Card header. The flag behind it runs the whole height of the card, dimmed, under everything the card carries. */}
              <div className="flex items-start justify-between mb-3 -mx-5 -mt-5 px-5 pt-5 pb-4">
                {/* Flag background */}
                <img
                  src={`https://flagcdn.com/w640/us-${state.id}.png`}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none"
                />
                {/* Gradient overlay so text stays readable */}
                {/* Content */}
                <div className="relative flex items-center gap-3">
                  <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/20 shadow-md">
                    <img
                      src={`https://flagcdn.com/w80/us-${state.id}.png`}
                      alt={`${state.name} flag`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const t = e.currentTarget;
                        t.onerror = null;
                        t.style.display = "none";
                        const fb = t.nextElementSibling as HTMLElement | null;
                        if (fb) fb.style.display = "flex";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-1 items-center justify-center hidden">
                      <span className="text-sm font-bold font-mono text-primary-foreground">
                        {state.abbreviation}
                      </span>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold font-sans text-foreground text-sm">
                      {/* The card opens on a click anywhere; for the keyboard and screen readers, on its name. */}
                      <button type="button" onClick={(e) => { e.stopPropagation(); setModalState(state); }} className="text-left cursor-pointer focus-visible:outline-none">
                        {state.name}
                      </button>
                    </h3>
                    <p className="text-xs text-muted-foreground font-sans">
                      {state.capital} · {state.region}
                    </p>
                  </div>
                </div>
                <div className="relative flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-xs border px-2 py-0.5 rounded-full font-sans ${partyColor[state.party]}`}
                  >
                    {state.party === "Democrat"
                      ? "D"
                      : state.party === "Republican"
                        ? "R"
                        : "I"}
                  </span>
                  {/* Follow: kept to its own click, so it does not open the card. */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void watch.toggle("state", state.id);
                    }}
                    aria-pressed={watch.isWatched("state", state.id)}
                    aria-label={watch.isWatched("state", state.id) ? `Unfollow ${state.name}` : `Follow ${state.name}`}
                    title={watch.isWatched("state", state.id) ? "Following" : "Follow"}
                    className="p-1.5 rounded-full bg-background/60 hover:bg-background/90 transition-colors cursor-pointer"
                  >
                    <Star
                      size={16}
                      weight={watch.isWatched("state", state.id) ? "fill" : "regular"}
                      className={watch.isWatched("state", state.id) ? "text-amber-500" : "text-foreground/70"}
                    />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div>
                  <p className="text-xs text-muted-foreground font-sans">GDP</p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {figureText(usdFromBillions(state.gdp))}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-sans">
                    Population
                  </p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {figureText((state.population / 1e6).toFixed(1))}M
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-sans">
                    Income Tax
                  </p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {figureText(state.stateTaxRate != null
                      ? state.stateTaxRate === 0
                        ? "None"
                        : `${state.stateTaxRate}%`
                      : "—")}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-sans">
                    State Sales Tax
                  </p>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {figureText(state.salesTaxRate != null
                      ? state.salesTaxRate === 0
                        ? "None"
                        : `${state.salesTaxRate}%`
                      : "—")}
                  </p>
                </div>
              </div>
              {/* Voter share mini bars */}
              {/* The slim style: each share a rounded bar in a gradient of its party's colour, on the faint track. */}
              {/* Spaced as the country card's Human Development block is: the bar, its line, and the same room under them. */}
              <div className="mb-2">
                <div className="flex gap-1 h-2 rounded-full overflow-hidden mb-1" style={{ background: SLIM_TRACK }}>
                  {state.voterShare.map((v, i) => (
                    <div
                      key={v.party}
                      className="h-full rounded-full"
                      style={{ width: `${v.pct}%`, background: slimFill(VOTER_COLORS[i]) }}
                    />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground font-sans">
                  {state.voterShare.map((v) => (
                    <span key={v.party}>
                      {v.party.slice(0, 3)} {v.pct}%
                    </span>
                  ))}
                </div>
              </div>
              {/* Chips as the Countries page's cards carry, as asked: the region as the continent is there, the year of admission
                  as the form of government is, and the published figures - median household income and the poverty rate, the
                  Census Bureau's - as the HDI and CPI are; then, as free schooling is there, a minimum wage the state sets above
                  the federal one. */}
              {(() => {
                const ind = STATE_INDICATORS[state.id];
                const poor = ind?.poverty.groups.find((g) => g.label === "Below poverty line");
                const own = state.minimumWage > 7.25;
                return (
                  <>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] border px-2 py-0.5 rounded-full font-sans ${REGION_TONE[state.region] ?? TONE.slate}`}>{state.region}</span>
                      <span className="text-[10px] text-muted-foreground font-sans px-2 py-0.5 rounded-full border border-border/60 bg-muted/40" title={`Admitted to the Union in ${state.statehood}`}>
                        Admitted {state.statehood}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {ind?.medianIncome && (
                          <span
                            className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-foreground"
                            title={`Median household income: $${ind.medianIncome.v.toLocaleString("en-US")} (US Census Bureau, American Community Survey, ${ind.medianIncome.y})`}
                          >
                            Income ${(ind.medianIncome.v / 1000).toFixed(1)}K
                          </span>
                        )}
                        {poor && (
                          <span
                            className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-foreground"
                            title={`People below the poverty line: ${poor.pct}% (US Census Bureau, American Community Survey, ${ind!.poverty.y})`}
                          >
                            Poverty {poor.pct}%
                          </span>
                        )}
                      </div>
                    </div>
                    {own && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span
                          className="inline-flex items-center gap-1 text-[10px] font-sans px-2 py-0.5 rounded-full border text-success border-success/30 bg-success/10 whitespace-nowrap"
                          title={`The state's minimum wage, above the federal $7.25: $${state.minimumWage.toFixed(2)} an hour (US Department of Labor${state.figureYears?.minimumWage ? `, ${state.figureYears.minimumWage}` : ""})`}
                        >
                          <Briefcase size={11} weight="fill" aria-hidden />
                          Minimum wage · ${state.minimumWage.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </>
                );
              })()}
            </article>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-3 modal-tile rounded-xl p-12 text-center">
              <p className="text-muted-foreground font-sans text-sm">
                No states match your filters.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
