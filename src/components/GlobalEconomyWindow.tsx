/**
 * The global economy's window, as asked: every economy in the world added up, the largest contributors, and the analytics of
 * the whole - laid out as an economy's own window is, in tabs.
 *
 *   Overview       how it stands now, its key figures, the world's economic stats (off the card, as asked), how the total is added up, and what it is made of by region and income
 *   Contributors   every economy by its share, the largest first, all regions or one, and who added the most in a year
 *   Growth         its output since 1990, its growth and what the OECD expects of it, and which economies grow fastest and shrink most
 *   Prices, Jobs & Debt   the degrees of inflation the economies are at, and the highest and lowest of each
 *   World Figures  every economic figure the site holds for the world as a whole (WorldCard's own panels)
 *
 * The figures are their publishers' own, each with its year. What is worked out here - the sum, a share, a count, a change in
 * dollars - is said to be. Pressing an economy opens its own window.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowsIn, ArrowsOut, ChartLineUp, Coins, GlobeHemisphereWest, ListBullets, Percent, Plus, Ranking, Scales, Users, X } from "@phosphor-icons/react";
import { BY_INCOME, INCOME_GROUPS, INCOME_SOURCE, WORLD } from "../data/worldview";
import type { Economy } from "../data/economiesData";
import { ECONOMY_INDICATORS_SOURCE } from "../data/economyIndicators";
import { OUTLOOK_COUNTRIES, OUTLOOK_GROUPS, PROJECTION_SOURCES, type Point } from "../data/projections";
import { SMALL_ECONOMY_T, WORLD_GDP_T, WORLD_GDP_YEAR, economyCode, fmtUsdB, fmtUsdT, statusOf } from "../lib/economyFace";
import { ECONOMY_STATUS_KEY } from "../lib/economyStatus";
import { globalEconomy, yearOf, type Field, type GlobalEconomy } from "../lib/globalEconomy";
import { inSentence } from "../lib/inSentence";
import { has } from "../lib/na";
import { CONTINENTS } from "../lib/newsSubjects";
import { OUTLOOK, WORLD_DEBT_SOURCES, WORLD_OUTLOOK_SOURCES } from "../lib/outlook";
import { lockScroll } from "../lib/scrollLock";
import { WORLD_FLAG } from "../lib/worldFlag";
import { ChipLine } from "./ChipLine";
import { CurrentStatus } from "./CurrentStatus";
import { OutlookChart, Section } from "./EconomyDetails";
import { figureText } from "./FigureText";
import { FollowStar } from "./FollowStar";
import { ACCENT, ChartNote, ChartTitle, FigureRow, FigureTile, MeasureBars, PartsBar, rampOf } from "./ModalCharts";
import { CategoryMark } from "./NewsCustomize";
import { SiteLoading } from "./SiteLoading";
import { SLIM_TRACK, slimFill } from "./SlimBars";
import { SourceLink } from "./SourceLink";
import { WindowTitle } from "./WindowTitle";
import { WORLD_PER_PERSON, worldLatest } from "./WorldEconomyCard";

const WorldFiguresOfEconomy = lazy(() =>
  import("./WorldCard").then((m) => ({
    default: () => (
      <div className="space-y-4">
        {m.WORLD_PANELS.filter((p) => p.ref.startsWith("economy-")).map((p) => (
          <m.WorldPanelPlaced key={p.ref} id={p.ref} gone={null} />
        ))}
      </div>
    ),
  })),
);

const pct = (v: number, dp = 1) => `${v < 0 ? "−" : ""}${Math.abs(v).toFixed(dp)}%`;
const signed = (v: number, dp = 1) => `${v > 0 ? "+" : ""}${pct(v, dp)}`;
/** A share, and one too small to show at one decimal said to be. */
const share = (v: number) => (v < 0.1 ? (v < 0.01 ? "<0.01%" : `${v.toFixed(2)}%`) : `${v.toFixed(1)}%`);
const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const I = { size: 14, weight: "bold" } as const;
/** The last year that is not a projection. */
const LAST = OUTLOOK.firstProjected - 1;
const series = (p: Point[] | undefined): [number, (number | null)[]] => (p?.length ? [p[0][0], p.map((x) => x[1])] : [LAST, []]);

type Pick = (e: Economy) => void;
type Row = { key: string; economy?: Economy; name: string; flag: string | null; v: number; text: string; sub?: string; color?: string; rank?: number };

/** Economies one under another, each its flag, its name, its figure and a bar on the scale of the largest shown. A press opens the economy's own window. */
function Rows({ rows, onPick, color = ACCENT, max, label }: { rows: Row[]; onPick: Pick; color?: string; max?: number; label: string }) {
  const top = max ?? Math.max(0, ...rows.map((r) => Math.abs(r.v)));
  return (
    <ol className="flex flex-col gap-1.5" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key}>
          <button
            type="button"
            disabled={!r.economy}
            onClick={() => r.economy && onPick(r.economy)}
            className="w-full text-left rounded-md px-1.5 py-1 enabled:hover:bg-muted/50 enabled:cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-center gap-2 min-w-0">
              {r.rank != null && <span className="w-7 shrink-0 text-right text-[10px] font-mono text-muted-foreground">{r.rank}</span>}
              {r.flag ? <img src={r.flag} alt="" loading="lazy" className="w-5 h-3.5 rounded-[2px] object-cover border border-border/60 shrink-0" /> : <span className="w-5 shrink-0" aria-hidden />}
              <span className="text-[11px] font-sans text-foreground truncate flex-1 min-w-0">{r.name}</span>
              <span className="text-[11px] font-mono text-foreground text-right shrink-0">
                <span className="font-semibold">{r.text}</span>
                {r.sub && <span className="text-muted-foreground"> · {r.sub}</span>}
              </span>
            </span>
            <span className="block h-1.5 rounded-full mt-1 text-foreground" style={{ background: SLIM_TRACK, marginLeft: r.rank != null ? "2.25rem" : 0 }} aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${top > 0 ? (100 * Math.abs(r.v)) / top : 0}%`, minWidth: r.v ? 3 : 0, background: slimFill(r.color ?? color) }} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Two lists of economies side by side: the one end of a figure and the other. */
function Ends({ g, field, onPick, text, high, low, colors, over = 0 }: { g: GlobalEconomy; field: Field; onPick: Pick; text: (v: number) => string; high: string; low: string; colors: [string, string]; /** Only economies of at least this GDP, in trillions. */ over?: number }) {
  // An old figure is history: only those of the last three years are set side by side, each with its year.
  const all = g.list
    .filter((c) => has(c.economy[field]) && c.gdp >= over && Number(yearOf(c.economy, field)) >= WORLD_GDP_YEAR - 2)
    .sort((a, b) => b.economy[field] - a.economy[field]);
  const row = (c: (typeof all)[number]): Row => ({ key: c.economy.id, economy: c.economy, name: c.economy.name, flag: c.flag, v: c.economy[field], text: text(c.economy[field]), sub: yearOf(c.economy, field) });
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
        <div>
          <ChartTitle>{high}</ChartTitle>
          <Rows rows={all.slice(0, 8).map(row)} onPick={onPick} color={colors[0]} label={high} />
        </div>
        <div>
          <ChartTitle>{low}</ChartTitle>
          <Rows rows={all.slice(-8).reverse().map(row)} onPick={onPick} color={colors[1]} label={low} />
        </div>
      </div>
      <ChartNote className="mt-2">
        Of {all.length} economies with a figure for {WORLD_GDP_YEAR - 2} or later{over ? ` and a GDP of $10 billion or more, so that one project in a very small economy does not head the list` : ""}. Each list has its own scale.
      </ChartNote>
    </>
  );
}

function Overview({ g }: { g: GlobalEconomy }) {
  const tile = (label: string, id: string, unit: string, dp = 1) => {
    const x = worldLatest(id);
    return <FigureTile key={id} label={label} value={x ? pct(x.v, dp) : "Not published"} sub={x ? `${unit} · ${x.year}` : undefined} />;
  };
  const gap = WORLD_GDP_T - g.total;
  const earlier = g.earlier.reduce((n, c) => n + c.gdp, 0);
  const oldest = Math.min(...g.earlier.map((c) => parseInt(c.year ?? "", 10)).filter(Number.isFinite));
  const income = BY_INCOME.find((x) => x.id === "gdp");
  const people = BY_INCOME.find((x) => x.id === "population");
  const part = (m: typeof income, id: string) => {
    const [v, w] = [m?.values[id as "HIC"]?.[1], m?.values.WLD?.[1]];
    return has(v) && has(w) ? (100 * v) / w : null;
  };
  return (
    <div className="space-y-4">
      <CurrentStatus of={{ kind: "world-economy" }} name="the world economy" />

      <Section icon={<GlobeHemisphereWest {...I} />} title="Key economic metrics" sub="The world as one economy">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <FigureTile label="GDP, every economy added up" value={fmtUsdT(g.total)} sub={`${g.list.length} economies, each its latest`} />
          {WORLD_PER_PERSON && <FigureTile label="GDP per person" value={`$${WORLD_PER_PERSON[1].toLocaleString("en-US")}`} sub={`current US$ · ${WORLD_PER_PERSON[0]}`} />}
          {tile("Real growth", "gdpGrowth", "a year")}
          {tile("Inflation", "inflation", "consumer prices, a year")}
          {tile("Unemployment", "unemployment", "of the labour force")}
          {tile("Government debt", "govDebt", "of GDP")}
        </div>
        <SourceLink sources={[WORLD.gdp.source, WORLD.gdpGrowth.source, WORLD.inflation.source, WORLD.unemployment.source, WORLD.govDebt.source]} className="mt-3" />
      </Section>

      <Section icon={<ListBullets {...I} />} title="Global economic stats" sub="The world's own figures, and counts across its economies">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {tile("Trade", "trade", "of GDP")}
          {tile("Investment", "investment", "of GDP")}
          {tile("Foreign investment", "fdi", "of GDP")}
          {tile("Youth unemployment", "youthUnemployment", "aged 15–24")}
          {tile("Extreme poverty", "extremePoverty", "of people")}
          <FigureTile label="Economies growing" value={`${g.grew.n}`} sub={`of ${g.grew.of} with a figure`} />
          <FigureTile label="Prices falling" value={`${g.priced.falling}`} sub={`of ${g.priced.of} with a figure`} />
          <FigureTile label="Over twice world inflation" value={`${g.priced.high}`} sub={`of ${g.priced.of} with a figure`} />
          <FigureTile label="Make half the output" value={`${g.half}`} sub={`of ${g.list.length} economies`} />
          <FigureTile label="Ten largest make" value={pct(g.topShare(10))} sub="of the world's GDP" />
        </div>
        <ChartNote className="mt-2">
          Trade is exports and imports of goods and services together; investment, what is spent on buildings, machinery, infrastructure and stocks; foreign investment, direct investment from abroad, net. Youth unemployment is as the ILO
          models it, and extreme poverty is living on less than $3.00 a day in 2021 purchasing power. The counts are worked out here from each economy's latest year.
        </ChartNote>
        <SourceLink sources={[WORLD.trade.source, WORLD.investment.source, WORLD.fdi.source, WORLD.youthUnemployment.source, WORLD.extremePoverty.source, ECONOMY_INDICATORS_SOURCE.worldBank]} className="mt-2" />
      </Section>

      <Section icon={<Plus {...I} />} title="How the total is added up" sub="Each economy's own latest published GDP, put together here">
        <div>
          <FigureRow label={`${g.ofLatest} economies with a figure for ${WORLD_GDP_YEAR}`} value={fmtUsdT(g.total - earlier)} />
          <FigureRow label={`${g.earlier.length} whose latest is for an earlier year, back to ${oldest}`} value={fmtUsdT(earlier)} />
          <FigureRow label={<b>Every economy added up</b>} value={fmtUsdT(g.total)} />
          <FigureRow label={`The World Bank's own world total for ${WORLD_GDP_YEAR}`} value={fmtUsdT(WORLD_GDP_T)} sub={`${fmtUsdT(Math.abs(gap))} ${gap >= 0 ? "more" : "less"}`} />
        </div>
        <ChartNote className="mt-2">
          The World Bank also fills in the years some economies have not published. Left out of the sum, as they are already inside another's:{" "}
          {listed([...new Set(g.within.map((w) => w.of))].map((of) => `${listed(g.within.filter((w) => w.of === of).map((w) => w.economy.name))} in ${of}'s`))}. No GDP is
          published for {listed(g.none.map((e) => e.name))}. Shares here and on every economy's card are of the World Bank's total.
        </ChartNote>
        <SourceLink sources={g.sources} className="mt-2" />
      </Section>

      <Section icon={<Scales {...I} />} title="What it is made of" sub="Where the world's output is made, and by how rich the economy is">
        <ChartTitle>By region · share of the world's GDP</ChartTitle>
        <PartsBar label="The world's GDP by region" columns={3} parts={g.regions.map((r) => ({ label: r.name, value: r.gdp, text: `${r.share.toFixed(1)}%`, color: r.color }))} />
        {income && (
          <>
            <ChartTitle className="mt-5">By income · share of the world's GDP, and of its people</ChartTitle>
            <MeasureBars
              label="The world's GDP by income group"
              max={100}
              refName="of its people:"
              rows={INCOME_GROUPS.flatMap((x, i) => {
                const [out, of] = [part(income, x.id), part(people, x.id)];
                return out == null ? [] : [{ label: `${x.label} · ${x.economies} economies`, value: out, text: pct(out), color: rampOf(INCOME_GROUPS.length)[INCOME_GROUPS.length - 1 - i], world: of == null ? null : { value: of, text: pct(of) } }];
              })}
            />
            <ChartNote className="mt-2">The bar is the group's share of output; the tick on it is its share of the world's people. The World Bank's groups and totals, {income.values.WLD?.[0]}.</ChartNote>
            <SourceLink sources={[income.source, INCOME_SOURCE]} className="mt-2" />
          </>
        )}
      </Section>
    </div>
  );
}

type Where = "all" | (typeof CONTINENTS)[number];
const WHERE: { k: Where; label: string; icon?: ReactNode }[] = [{ k: "all", label: "Everywhere", icon: <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white bg-neutral-600" aria-hidden><GlobeHemisphereWest size={11} weight="fill" /></span> }, ...CONTINENTS.map((c) => ({ k: c, label: c, icon: <CategoryMark label={c} /> }))];
const STEP = 25;

function Contributors({ g, onPick }: { g: GlobalEconomy; onPick: Pick }) {
  const [where, setWhere] = useState<Where>("all");
  const [count, setCount] = useState(STEP);
  const here = where === "all" ? g.list : g.list.filter((c) => c.region === where);
  const part = here.reduce((n, c) => n + c.share, 0);
  // The same publisher's figures for both years - the World Bank's, and Taiwan's own statistics office's - so that one method is set against itself.
  const moved = useMemo(() => {
    const at = (p: Point[], y: number) => p.find((x) => x[0] === y)?.[1];
    const byCode = new Map(g.list.map((c) => [economyCode(c.economy), c]));
    return OUTLOOK_COUNTRIES.flatMap((c) => {
      const [was, now] = [at(c.gdp, LAST - 1), at(c.gdp, LAST)];
      if (!has(was) || !has(now)) return [];
      const own = byCode.get(c.code ?? "");
      return [{ key: c.iso3, economy: own?.economy, name: own?.economy.name ?? c.name, flag: own?.flag ?? null, v: now - was, text: `${now >= was ? "+" : "−"}${fmtUsdB(Math.abs(now - was))}`, sub: signed((100 * (now - was)) / was) }];
    }).sort((a, b) => b.v - a.v);
  }, [g]);
  const worldMoved = (() => {
    const at = (y: number) => OUTLOOK_GROUPS.world.gdp?.find((x) => x[0] === y)?.[1];
    const [was, now] = [at(LAST - 1), at(LAST)];
    return has(was) && has(now) ? now - was : null;
  })();
  const fell = moved.filter((m) => m.v < 0).reverse().slice(0, 8);
  const smallest = g.list.slice(-100).reduce((n, c) => n + c.share, 0);
  return (
    <div className="space-y-4">
      <Section icon={<Coins {...I} />} title="How much the largest make" sub="How far the world's output rests on a few economies">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <FigureTile label="Make half the world's output" value={`${g.half} economies`} sub={listed(g.list.slice(0, g.half).map((c) => c.economy.name))} />
          <FigureTile label="The ten largest make" value={pct(g.topShare(10))} sub="of the world's GDP" />
          <FigureTile label="The twenty largest make" value={pct(g.topShare(20))} sub="of the world's GDP" />
          <FigureTile label="The hundred smallest make" value={share(smallest)} sub="of the world's GDP" />
        </div>
      </Section>

      <Section icon={<Ranking {...I} />} title="Every contributor" sub="Each economy's GDP and its share of the world's, the largest first">
        <ChipLine
          items={WHERE}
          value={where}
          onPick={(k) => {
            setWhere(k);
            setCount(STEP);
          }}
          label="Where the economies are"
          noun="regions"
          className="mb-3"
        />
        <p className="text-[11px] font-sans text-muted-foreground mb-2">
          {here.length} economies{where === "all" ? "" : ` in ${where}, ${share(part)} of the world's GDP`}. The number is an economy's place in the world.
        </p>
        <Rows
          label="Economies by GDP"
          onPick={onPick}
          rows={here.slice(0, count).map((c) => ({
            key: c.economy.id,
            economy: c.economy,
            rank: c.rank,
            name: c.economy.name,
            flag: c.flag,
            v: c.gdp,
            text: share(c.share),
            sub: `${fmtUsdT(c.gdp)}${c.year === String(WORLD_GDP_YEAR) ? "" : ` in ${c.year}`}`,
            color: g.regions.find((r) => r.name === c.region)?.color,
          }))}
        />
        {count < here.length && (
          <button type="button" onClick={() => setCount(here.length)} className="mt-3 px-3 py-1 rounded-full text-[11px] font-medium font-sans border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer">
            Show all {here.length}
          </button>
        )}
        <SourceLink sources={g.sources} className="mt-3" />
      </Section>

      <Section icon={<ChartLineUp {...I} />} title={`Who added the most, ${LAST - 1} to ${LAST}`} sub="The change in each economy's GDP in US dollars">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
          <div>
            <ChartTitle>Added the most</ChartTitle>
            <Rows rows={moved.slice(0, 8)} onPick={onPick} color="#10b981" label="Economies that added the most" />
          </div>
          <div>
            <ChartTitle>Fell the most</ChartTitle>
            <Rows rows={fell} onPick={onPick} color="#f43f5e" label="Economies that fell the most" />
          </div>
        </div>
        <ChartNote className="mt-2">
          {worldMoved != null && `The world's GDP rose by ${fmtUsdB(worldMoved)} in all. `}
          Of {moved.length} economies with a figure for both years. In current dollars, so a change in a currency's rate or in prices counts as well as growth. Each list has its own scale.
        </ChartNote>
        <SourceLink sources={[PROJECTION_SOURCES.past, PROJECTION_SOURCES.taiwan]} className="mt-2" />
      </Section>
    </div>
  );
}

function Growth({ g, onPick }: { g: GlobalEconomy; onPick: Pick }) {
  const inTrillions: Point[] = WORLD.gdp.series.map(([y, v]) => [y, v / 1e12]);
  const at = (p: Point[] | undefined, y: number) => p?.find((x) => x[0] === y)?.[1];
  const groups = [
    { label: "The world", o: OUTLOOK_GROUPS.world },
    { label: "The OECD's members", o: OUTLOOK_GROUPS.oecd },
    { label: "Every other economy", o: OUTLOOK_GROUPS.others },
  ];
  return (
    <div className="space-y-4">
      <Section icon={<ChartLineUp {...I} />} title="The world's output" sub={`GDP in current US dollars, ${inTrillions[0][0]} to ${WORLD_GDP_YEAR}`}>
        <OutlookChart series={series(inTrillions)} name="World GDP" fmt={(v) => `$${v.toFixed(1)} trillion`} tick={(v) => `$${Math.round(v)}T`} projected={false} label="The world's GDP by year" />
        <SourceLink sources={[WORLD.gdp.source]} className="mt-2" />
      </Section>

      <Section icon={<ChartLineUp {...I} />} title="Growth and what is expected" sub="Real GDP growth, a year: the OECD's estimates, then its projections">
        <OutlookChart series={series(OUTLOOK_GROUPS.world.growth)} name="World growth" fmt={(v) => signed(v)} projected label="The world's real growth by year" />
        <ChartTitle className="mt-4">
          Real growth, {LAST}, {LAST + 1} and {OUTLOOK.lastYear}
        </ChartTitle>
        <div>
          {groups.map((x) => {
            const [a, b, c] = [LAST, LAST + 1, OUTLOOK.lastYear].map((y) => at(x.o.growth, y));
            return <FigureRow key={x.label} label={x.label} value={has(a) ? signed(a) : "Not published"} sub={has(b) && has(c) ? `${signed(b)} and ${signed(c)} projected` : undefined} />;
          })}
        </div>
        <ChartNote className="mt-2">
          The OECD weighs economies by what their money buys, which gives fast-growing ones more weight; the World Bank's world growth, weighed at market rates, is{" "}
          {pct(worldLatest("gdpGrowth")!.v)} for {worldLatest("gdpGrowth")!.year}.
        </ChartNote>
        <SourceLink sources={[...WORLD_OUTLOOK_SOURCES.slice(1), WORLD.gdpGrowth.source]} className="mt-2" />
      </Section>

      <Section icon={<Ranking {...I} />} title="Growing and shrinking" sub={`${g.grew.n} of the ${g.grew.of} economies with a figure grew in their latest year`}>
        <Ends g={g} field="gdpGrowthRate" onPick={onPick} text={(v) => signed(v)} high="Fastest growing" low="Slowest, or shrinking" colors={["#10b981", "#f43f5e"]} over={SMALL_ECONOMY_T} />
        <SourceLink sources={g.sources.slice(0, 3)} className="mt-2" />
      </Section>
    </div>
  );
}

function Prices({ g, onPick }: { g: GlobalEconomy; onPick: Pick }) {
  const degrees = ECONOMY_STATUS_KEY.filter((k) => k.key !== "unknown").map((k) => ({ label: k.label, color: k.edge, n: g.list.filter((c) => statusOf(c.economy).key === k.key).length }));
  const wb = ECONOMY_INDICATORS_SOURCE.worldBank;
  return (
    <div className="space-y-4">
      <Section icon={<Percent {...I} />} title="Inflation" sub="How fast prices rise across the world's economies">
        <ChartTitle>Economies by their inflation · {g.priced.of} with a figure</ChartTitle>
        <PartsBar label="Economies by their inflation against the world's" parts={degrees.map((d) => ({ label: d.label, value: d.n, text: `${d.n}`, color: d.color }))} />
        <ChartNote className="mt-1 mb-4">Each economy's latest year against the world's for the same year: the colours of the tab down each card's side.</ChartNote>
        <Ends g={g} field="inflationRate" onPick={onPick} text={(v) => pct(v)} high="Highest inflation" low="Lowest inflation" colors={["#f43f5e", "#0ea5e9"]} />
        <ChartTitle className="mt-5">The world's inflation</ChartTitle>
        <OutlookChart series={series(OUTLOOK_GROUPS.world.inflation)} name="World inflation" fmt={(v) => pct(v)} projected={false} label="The world's inflation by year" />
        <ChartNote className="mt-2">The World Bank's figure for the world is the middle one of its economies' rates, so a few with fast-rising prices do not lift it.</ChartNote>
        <SourceLink sources={[wb, WORLD.inflation.source]} className="mt-2" />
      </Section>

      <Section icon={<Users {...I} />} title="Unemployment" sub={`${pct(worldLatest("unemployment")!.v)} of the world's labour force in ${worldLatest("unemployment")!.year}`}>
        <Ends g={g} field="unemploymentRate" onPick={onPick} text={(v) => pct(v)} high="Highest unemployment" low="Lowest unemployment" colors={["#f59e0b", "#10b981"]} />
        <SourceLink sources={[wb]} className="mt-2" />
      </Section>

      <Section icon={<Scales {...I} />} title="Government debt" sub={`${pct(worldLatest("govDebt")!.v)} of the world's GDP in ${worldLatest("govDebt")!.year}`}>
        <Ends g={g} field="debtToGDPRatio" onPick={onPick} text={(v) => pct(v)} high="Owe the most · % of their GDP" low="Owe the least · % of their GDP" colors={["#f59e0b", "#10b981"]} />
        <ChartTitle className="mt-5">The world's government debt · % of GDP</ChartTitle>
        <OutlookChart series={series(OUTLOOK_GROUPS.world.debt)} name="World government debt" fmt={(v) => pct(v)} projected={false} label="The world's government debt by year" />
        <ChartNote className="mt-2">Added up here: each government's debt as a share of its GDP, as the World Bank holds it, in dollars, over the GDP of the economies counted.</ChartNote>
        <SourceLink sources={WORLD_DEBT_SOURCES} className="mt-2" />
      </Section>
    </div>
  );
}

const TABS = [
  { id: "overview", label: "Overview", icon: <ListBullets size={13} weight="bold" /> },
  { id: "contributors", label: "Contributors", icon: <Ranking size={13} weight="bold" /> },
  { id: "growth", label: "Growth", icon: <ChartLineUp size={13} weight="bold" /> },
  { id: "prices", label: "Prices, Jobs & Debt", icon: <Percent size={13} weight="bold" /> },
  { id: "world", label: "World Figures", icon: <GlobeHemisphereWest size={13} weight="bold" /> },
] as const;

export default function GlobalEconomyWindow({ onClose, onPick }: { onClose: () => void; /** Opens an economy's own window in this one's place. */ onPick: Pick }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("overview");
  const [isExpanded, setIsExpanded] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const g = useMemo(() => globalEconomy(), []);
  useEffect(() => {
    const unlock = lockScroll();
    const key = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && onClose();
    window.addEventListener("keydown", key);
    return () => {
      unlock();
      window.removeEventListener("keydown", key);
    };
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="The global economy"
        className={`relative z-10 rounded-2xl w-full shadow-2xl animate-fade-in modal-glass border overflow-y-auto transition-all duration-300 ${isExpanded ? "max-w-full max-h-full m-0" : "max-w-3xl max-h-[90vh]"}`}
      >
        <div className="p-6">
          <WindowTitle title="Global Economy" note={`${g.list.length} economies added up`}>
            <FollowStar where="window" id="economy:world" name="Global Economy" to="/dashboard/economies?open=world" sub="World" />
            <button
              onClick={() => setIsExpanded((v) => !v)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              aria-label={isExpanded ? "Collapse modal" : "Expand to full screen"}
              title={isExpanded ? "Collapse" : "Expand to full screen"}
            >
              {isExpanded ? <ArrowsIn size={18} /> : <ArrowsOut size={18} />}
            </button>
            <button onClick={onClose} className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer" aria-label="Close">
              <X size={18} />
            </button>
          </WindowTitle>

          {/* The flag and the total, as a place's window opens on its own. */}
          <div className="flex items-center gap-4 mt-2">
            <img src={WORLD_FLAG} alt="International Flag of Planet Earth" className="w-20 h-[3.35rem] rounded-xl object-cover shrink-0 border border-border shadow-md" />
            <div className="min-w-0">
              <p className="text-2xl font-bold font-mono text-foreground leading-tight">{figureText(fmtUsdT(g.total))}</p>
              <p className="text-[11px] font-sans text-muted-foreground leading-snug">
                The GDP of every economy that publishes one, added up. {listed(g.list.slice(0, 3).map((c) => `${inSentence(c.economy.name)} makes ${share(c.share)}`)).replace(/^./, (x) => x.toUpperCase())}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 mt-4 bg-muted/60 rounded-xl p-1 border border-border/60 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden modal-tabs">
            {TABS.map((x) => (
              <button
                key={x.id}
                type="button"
                onClick={() => {
                  setTab(x.id);
                  dialog.current?.scrollTo({ top: 0 });
                }}
                aria-pressed={tab === x.id}
                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium font-sans whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  tab === x.id ? "bg-card text-foreground shadow-sm border border-border/60" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {x.icon}
                {x.label}
              </button>
            ))}
          </div>

          <div key={tab} className="mt-4 animate-fade-in">
            {tab === "overview" && <Overview g={g} />}
            {tab === "contributors" && <Contributors g={g} onPick={onPick} />}
            {tab === "growth" && <Growth g={g} onPick={onPick} />}
            {tab === "prices" && <Prices g={g} onPick={onPick} />}
            {tab === "world" && (
              <Suspense fallback={<SiteLoading label="Loading the world's figures" />}>
                <WorldFiguresOfEconomy />
              </Suspense>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
