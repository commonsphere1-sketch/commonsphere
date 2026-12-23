/**
 * A US state's face card: its flag behind it, its GDP, people and taxes, how its voters last split, and its published income
 * and poverty. The States page's own card, in a file of its own so that a reader can place the same one on the Dashboard.
 */
import { Briefcase, Star } from "@phosphor-icons/react";
import type { USState } from "../data/statesData";
import { STATE_INDICATORS } from "../data/stateIndicators";
import { SUBNATION_FLAG_COLOR } from "../data/subnationFlagColors";
import { TONE } from "../lib/chipTone";
import { seen } from "../lib/flagColor";
import { usdFromBillions } from "../lib/money";
import { REGION_TONE, partyColor } from "../lib/stateFace";
import { useWatchlist } from "../contexts/WatchlistContext";
import { figureText } from "./FigureText";
import { SLIM_TRACK, slimFill } from "./SlimBars";

/** The parties' colours, for the vote. */
const VOTER_COLORS = ["#3b82f6", "#ef4444", "#a3a3a3"];

export function StateFaceCard({ state, onOpen }: { state: USState; /** Opens the state's window. */ onOpen: () => void }) {
  const watch = useWatchlist();
  return (
    <article
      onClick={onOpen}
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
              <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="text-left cursor-pointer focus-visible:outline-none">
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
  );
}
