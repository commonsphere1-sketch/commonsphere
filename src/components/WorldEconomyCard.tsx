/**
 * The global economy's card, as asked: first on the Economies page's list, made as every economy's card there is
 * (EconomyFaceCard), with the International Flag of Planet Earth behind it as the Worldview page's world has it.
 *
 * It is every economy added up (lib/globalEconomy): the sum of their GDPs, the regions it is made of, and the largest
 * contributors. Its other figures are the world's own, as the World Bank publishes them, and the IMF's for government debt,
 * each with its year - and counts across the economies themselves. The whole card opens the full analytics
 * (GlobalEconomyWindow).
 */
import { TrendDown, TrendUp } from "@phosphor-icons/react";
import { BY_INCOME, WORLD } from "../data/worldview";
import { WORLD_GDP_T, fmtUsdT } from "../lib/economyFace";
import { globalEconomy } from "../lib/globalEconomy";
import { WORLD_FLAG, WORLD_FLAG_BLUE } from "../lib/worldFlag";
import { figureText } from "./FigureText";
import { FollowStar } from "./FollowStar";
import { SourceLink } from "./SourceLink";

/** The world's latest figure of a kind and its year, or null where none is held. */
export const worldLatest = (id: string) => {
  const m = WORLD[id];
  const last = m?.series[m.series.length - 1];
  return last ? { year: last[0], v: last[1] } : null;
};
const pct = (id: string, dp = 1) => {
  const x = worldLatest(id);
  return x ? { value: `${x.v.toFixed(dp)}%`, year: x.year } : null;
};
/** The World Bank's output per person for the world, in dollars. */
export const WORLD_PER_PERSON = BY_INCOME.find((x) => x.id === "gdpPerCapita")?.values.WLD;

/** Whether a search of the economies finds this card: by its name, or by the world's. */
export const isWorldEconomy = (search: string) => "global economy the world economy".includes(search.trim().toLowerCase());

export function WorldEconomyCard({ onOpen, short = false }: { /** Opens the global economy's window. */ onOpen: () => void; /** As tall as an economy's card and no taller, for a row of them: without its contributors and its tiles, which the window has. */ short?: boolean }) {
  const g = globalEconomy();
  const growth = worldLatest("gdpGrowth");
  const head = [
    { label: "GDP/Capita", at: WORLD_PER_PERSON ? { value: `$${WORLD_PER_PERSON[1].toLocaleString("en-US")}`, year: WORLD_PER_PERSON[0] } : null },
    { label: "Inflation", at: pct("inflation") },
    { label: "Unemployment", at: pct("unemployment") },
    { label: "Debt/GDP", at: pct("govDebt") },
  ];
  const world = [
    { label: "Trade", of: "of GDP", at: pct("trade"), note: "Exports and imports of goods and services together" },
    { label: "Investment", of: "of GDP", at: pct("investment"), note: "Spent on buildings, machinery, infrastructure and stocks" },
    { label: "Foreign Investment", of: "of GDP", at: pct("fdi"), note: "Foreign direct investment, net inflows" },
    { label: "Youth Unemployment", of: "aged 15-24", at: pct("youthUnemployment"), note: "Of the labour force aged 15 to 24, as the ILO models it" },
    { label: "Extreme Poverty", of: "of people", at: pct("extremePoverty"), note: "Living on less than $3.00 a day, in 2021 purchasing power" },
  ].map((s) => ({ label: s.label, value: s.at?.value ?? "No data", sub: s.at ? `${s.of} · ${s.at.year}` : "", note: s.note }));
  const across = [
    { label: "Economies Growing", value: `${g.grew.n}`, sub: `of ${g.grew.of} with a figure`, note: "Real GDP rose in its latest year" },
    { label: "Prices Falling", value: `${g.priced.falling}`, sub: `of ${g.priced.of} with a figure`, note: "Consumer prices fell in its latest year" },
    { label: "Over Twice World Inflation", value: `${g.priced.high}`, sub: `of ${g.priced.of} with a figure`, note: "Consumer prices rose by more than twice the world's rate for the same year" },
    { label: "Make Half of It", value: `${g.half}`, sub: `of ${g.list.length} economies`, note: `The ${g.half} largest economies make half the world's output` },
    { label: "Ten Largest Make", value: `${g.topShare(10).toFixed(1)}%`, sub: "of the world's GDP", note: "The ten largest economies' GDP together" },
  ];
  const made = [
    { label: "Services", at: pct("servicesVA") },
    { label: "Industry", at: pct("industryVA") },
    { label: "Farming", at: pct("agricultureVA") },
  ];
  const tiles = (rows: typeof world) => (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
      {rows.map((s) => (
        <div key={s.label} title={s.note} className="rounded-md bg-background/50 border border-border/40 px-1.5 py-1 text-center">
          <p className="text-[8px] text-muted-foreground font-sans leading-tight mb-0.5">{s.label}</p>
          <p className="text-xs font-bold font-mono leading-tight text-foreground">{figureText(s.value)}</p>
          <p className="text-[8px] text-muted-foreground font-sans leading-tight mt-0.5">{s.sub}</p>
        </div>
      ))}
    </div>
  );
  const small = "text-[11px] font-bold font-sans text-muted-foreground uppercase tracking-widest mb-1.5";
  return (
    <article
      onClick={onOpen}
      className="cs-glow-card modal-tile relative overflow-hidden rounded-xl p-2 pl-3.5 cursor-pointer focus-within:ring-2 focus-within:ring-ring transition-all duration-200 hover:scale-[1.01] flex-1 min-w-0"
      style={{ "--glow": WORLD_FLAG_BLUE } as React.CSSProperties}
    >
      {/* The flag behind the whole card, dimmed, as every economy's has its own. */}
      <img src={WORLD_FLAG} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none" />
      {/* The tab down its side is in ink: the colours say how an economy stands to the world's inflation, and this is the world's. */}
      <div aria-hidden className="absolute inset-y-0 left-0 w-[3px] pointer-events-none bg-foreground" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3 mb-1">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
              <h2 className="text-base font-semibold font-sans text-foreground leading-tight">
                {/* The card opens on a click anywhere; for the keyboard and screen readers, on its name. */}
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen();
                  }}
                  className="text-left cursor-pointer focus-visible:outline-none"
                >
                  Global Economy
                </button>
              </h2>
              <span className="text-xs text-muted-foreground border border-border px-1.5 py-px rounded-full font-sans">World</span>
              <span className="text-xs text-muted-foreground border border-border px-1.5 py-px rounded-full font-sans">{g.list.length} economies added up</span>
            </div>
            <p className="text-xs text-muted-foreground font-sans leading-tight">Every economy's latest published GDP together · the World Bank's own world total is {fmtUsdT(WORLD_GDP_T)}</p>
          </div>
          <div className="text-right shrink-0">
            <div className="flex items-center justify-end gap-2">
              <FollowStar id="economy:world" name="Global Economy" to="/dashboard/economies?open=world" sub="World" />
              <p className="text-lg font-bold font-mono text-secondary leading-tight">{figureText(fmtUsdT(g.total))}</p>
            </div>
            {growth && (
              <p className={`text-xs font-mono flex items-center gap-0.5 justify-end ${growth.v >= 0 ? "text-success" : "text-destructive"}`} title={`The world's real growth in ${growth.year}, World Bank`}>
                {growth.v >= 0 ? <TrendUp size={10} weight="bold" /> : <TrendDown size={10} weight="bold" />}
                {growth.v >= 0 ? "+" : ""}
                {growth.v.toFixed(1)}%
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-0.5 mb-1.5">
          {head.map((x) => (
            <div key={x.label}>
              <p className="text-[11px] text-muted-foreground font-sans">{x.label}</p>
              <p className="text-sm font-bold font-mono text-foreground leading-tight">
                {figureText(x.at?.value ?? "No data")}
                {x.at && <span className={`text-[10px] font-normal font-sans text-muted-foreground ${short ? "block" : ""}`}>{short ? "" : " · "}{x.at.year}</span>}
              </p>
            </div>
          ))}
        </div>

        {/* What it is made of: where an economy's card has its own GDP on this line, every economy in the world, by region. */}
        <div className="mb-1">
          <div className="flex justify-between gap-3 text-[11px] mb-0.5">
            <span className="text-muted-foreground font-sans">GDP, by region</span>
            <span className="font-mono text-muted-foreground">all {g.list.length} economies</span>
          </div>
          {/* In full colour, not the site's fading bar: on the flag's blue the pale end of each was lost. */}
          <div className="h-2 flex gap-[3px]" aria-hidden>
            {g.regions.map((r) => (
              <span key={r.name} className="h-full min-w-[4px] rounded-full" style={{ flexGrow: r.gdp, flexBasis: 0, background: r.color }} title={`${r.name}: ${fmtUsdT(r.gdp)}`} />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
            {g.regions.map((r) => (
              <li key={r.name} className="inline-flex items-center gap-1 text-[11px] font-sans text-foreground" title={`${r.count} economies, ${fmtUsdT(r.gdp)}`}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: r.color }} aria-hidden />
                {r.name} <span className="font-mono font-semibold">{r.share.toFixed(1)}%</span>
              </li>
            ))}
          </ul>
        </div>

        {!short && (
        <>
        <div className="mt-2 pt-2 border-t border-border/40">
          <p className={small}>Largest Contributors</p>
          <ol className="grid grid-cols-2 sm:grid-cols-5 gap-1">
            {g.list.slice(0, 10).map((c) => (
              <li key={c.economy.id} className="rounded-md bg-background/50 border border-border/40 px-1.5 py-1 flex items-center gap-1.5 min-w-0" title={`${c.economy.name}: ${fmtUsdT(c.gdp)} in ${c.year}`}>
                {c.flag && <img src={c.flag} alt="" loading="lazy" className="w-5 h-3.5 rounded-[2px] object-cover border border-border/60 shrink-0" />}
                <span className="min-w-0">
                  <span className="block text-[11px] font-sans text-foreground leading-tight truncate">{c.economy.name}</span>
                  <span className="block text-[10px] font-mono text-muted-foreground leading-tight">
                    <span className="font-bold text-foreground">{c.share.toFixed(1)}%</span> · {fmtUsdT(c.gdp)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-2 pt-2 border-t border-border/40">
          <p className={small}>Global Economic Stats</p>
          {tiles(world)}
          <div className="mt-1">{tiles(across)}</div>
        </div>
        </>
        )}

        {/* What the world's output is made of, where an economy's card has what it sells. */}
        <div className="flex flex-wrap items-center gap-1 mt-2">
          {made.map(
            (m) =>
              m.at && (
                <span key={m.label} className="text-xs bg-secondary/10 text-secondary border border-secondary/20 px-1.5 py-px rounded-full font-sans">
                  {m.label} {m.at.value} of output · {m.at.year}
                </span>
              ),
          )}
          {/* Its own press: it must not open the card. */}
          <span className="ml-auto" onClick={(e) => e.stopPropagation()}>
            <SourceLink sources={[WORLD.gdp.source, WORLD.govDebt.source, ...g.sources.filter((s) => s.label !== WORLD.gdp.source.label)]} />
          </span>
        </div>
      </div>
    </article>
  );
}
