/**
 * A country's face card: its flag behind it, four of its headline figures, its human development on its own scale, and what
 * its people are given free. The Countries page's own card, in a file of its own so that a reader can place the same one on
 * the Dashboard.
 */
import { MapPin, Star } from "@phosphor-icons/react";
import type { Country } from "../data/countriesData";
import { capitalLabel, continentColors, countryExt, coverageLabel, hdiBadge, nameOfCode } from "../lib/countryFace";
import { flagColor } from "../lib/flagColor";
import { hdiTitle } from "../lib/hdiTier";
import { has, na, orZero } from "../lib/na";
import { fmtArea, fmtGDP, fmtPop } from "../lib/placeFormat";
import { useWatchlist } from "../contexts/WatchlistContext";
import { figureText } from "./FigureText";
import { ACCENT } from "./ModalCharts";
import { ServiceBadges } from "./PublicServices";
import { SLIM_TRACK, slimFill } from "./SlimBars";

export function CountryFaceCard({ country, onOpen }: { country: Country; /** Opens the country's window. */ onOpen: () => void }) {
  const watch = useWatchlist();
  const ext = countryExt(country.id);
  const hdiBg = hdiBadge(country.humanDevelopmentIndex);
  const continentCls = continentColors[country.continent] ?? "text-muted-foreground border-border bg-muted";
  return (
    <article
      onClick={onOpen}
      // Lit in its flag's colour when pointed at, as asked.
      className="cs-glow-card modal-tile relative isolate overflow-hidden rounded-xl p-5 cursor-pointer transition-all duration-200 hover:scale-[1.01] focus-within:ring-2 focus-within:ring-ring"
      style={{ "--glow": flagColor(country.code) ?? undefined } as React.CSSProperties}
    >
      {/* Card header. The flag behind it runs the whole height of the card, dimmed, under everything the card carries. */}
      <div className="flex items-start justify-between mb-3 -mx-5 -mt-5 px-5 pt-5 pb-4">
        {/* Flag background */}
        <img
          src={`https://flagcdn.com/w640/${country.code.toLowerCase()}.png`}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-10 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
        {/* Flag + name */}
        <div className="relative flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-white/20 shadow-md">
            <img
              src={`https://flagcdn.com/w80/${country.code.toLowerCase()}.png`}
              alt={`${country.name} flag`}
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
              <span className="text-[10px] font-bold font-mono text-primary-foreground">
                {country.code}
              </span>
            </div>
          </div>
          <div>
            <h2 className="font-semibold font-sans text-foreground text-sm">
              {/* The card opens on a click anywhere; for the keyboard and screen readers, on its name. */}
              <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="text-left cursor-pointer focus-visible:outline-none">
                {country.name}
              </button>
            </h2>
            <p className="text-xs text-muted-foreground font-sans flex items-center gap-1">
              <MapPin size={10} />
              {capitalLabel(country)} · {country.continent}
            </p>
            {/* Under the name, where it has room at any width;
                beside it, it was squeezed to a sliver. */}
            {coverageLabel(country) && (
              <span
                className="inline-block mt-1 text-[10px] font-sans px-2 py-0.5 rounded-full border border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                title="International bodies publish fewer figures here; open the card for what is and is not available."
              >
                {coverageLabel(country)}
              </span>
            )}
          </div>
        </div>
        {/* Follow: kept to its own click, so it does not open the card. */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void watch.toggle("country", country.id);
          }}
          aria-pressed={watch.isWatched("country", country.id)}
          aria-label={
            watch.isWatched("country", country.id) ? `Unfollow ${country.name}` : `Follow ${country.name}`
          }
          title={watch.isWatched("country", country.id) ? "Following" : "Follow"}
          className="relative shrink-0 p-1.5 rounded-full bg-background/60 hover:bg-background/90 transition-colors cursor-pointer"
        >
          <Star
            size={16}
            weight={watch.isWatched("country", country.id) ? "fill" : "regular"}
            className={watch.isWatched("country", country.id) ? "text-amber-500" : "text-foreground/70"}
          />
        </button>
      </div>

      {/* Key stats. A place with no permanent population has
          no GDP, growth or life expectancy to show, so its card
          says what it is instead, in the same four slots. */}
      {country.uninhabited ? (
      /* Words in the site's text face, numbers in mono, as on
         every other card. The two longer values take the full
         width, so they wrap between words instead of inside them;
         the full status is in the title and in the card itself. */
      <div className="mb-3 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground font-sans">Area</p>
            <p className="text-sm font-bold font-mono text-foreground">{figureText(fmtArea(country.areaKm2))}</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground font-sans">Population</p>
            <p className="text-sm font-semibold font-sans text-foreground">None</p>
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground font-sans">
            {country.sovereign ? "Administered by" : "Governed by"}
          </p>
          <p className="text-sm font-semibold font-sans text-foreground leading-snug">
            {country.sovereign ? nameOfCode(country.sovereign) : "Antarctic Treaty"}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground font-sans">Status</p>
          <p
            className="text-xs font-sans text-foreground leading-snug line-clamp-2"
            title={country.governmentType}
          >
            {country.governmentType}
          </p>
        </div>
      </div>
      ) : (
      /* Four slots, filled from the figures the place has: GDP,
         population, growth and life expectancy where published,
         and GDP per capita, area, unemployment or inflation in
         place of any that are not, so a territory's card is not a
         row of dashes. Nothing is estimated to fill a gap. */
      <div className="grid grid-cols-2 gap-2 mb-3">
        {(() => {
          const g = country.gdpGrowth;
          const pool: { label: string; value: string; color?: string; text?: boolean }[] = [];
          const add = (ok: boolean, label: string, value: () => string, color?: string) => {
            if (ok) pool.push({ label, value: value(), color });
          };
          const addText = (value: string | undefined, label: string) => {
            if (value && value !== "None") pool.push({ label, value, text: true });
          };
          add(has(country.gdp), "GDP", () => fmtGDP(country.gdp));
          add(has(country.population), "Population", () => fmtPop(country.population));
          add(has(g), "GDP Growth", () => `${g >= 0 ? "+" : ""}${Number(g.toFixed(2))}%`, g >= 0 ? "text-success" : "text-destructive");
          add(has(country.lifeExpectancy), "Life Expect.", () => `${country.lifeExpectancy} yrs`);
          add(has(country.gdpPerCapita), "GDP per capita", () => `$${Math.round(country.gdpPerCapita).toLocaleString()}`);
          add(has(country.areaKm2), "Area", () => fmtArea(country.areaKm2));
          add(has(country.unemploymentRate), "Unemployment", () => `${Number(country.unemploymentRate.toFixed(2))}%`);
          add(has(country.inflationRate), "Inflation", () => `${Number(country.inflationRate.toFixed(2))}%`);
          add(ext?.medianAge != null, "Median age", () => `${ext!.medianAge} yrs`);
          add(ext?.urbanPct != null, "Urban", () => `${ext!.urbanPct}%`);
          add(ext?.internetPct != null, "Online", () => `${ext!.internetPct}%`);
          // Last, facts every place has, in words rather than figures.
          addText(country.currency, "Currency");
          addText(country.officialLanguages[0], "Language");
          const slots = pool.slice(0, 4);
          return slots.map(({ label, value, color, text }) => (
            <div key={label} className="min-w-0">
              <p className="text-xs text-muted-foreground font-sans">{label}</p>
              <p
                className={`text-sm font-bold ${text ? "font-sans leading-snug" : "font-mono"} ${color ?? "text-foreground"}`}
              >
                {value}
              </p>
            </div>
          ));
        })()}
      </div>
      )}

      {/* HDI progress bar, where an HDI is published */}
      {has(country.humanDevelopmentIndex) && (
      <div className="mb-2">
        <div className="flex justify-between text-[10px] mb-1">
          <span className="text-muted-foreground font-sans">
            Human Development
          </span>
          <span className="font-mono font-semibold text-foreground">
            {na(country.humanDevelopmentIndex, (v) => String(v))}
          </span>
        </div>
        {/* On its own scale, 0 to 1, in the country's own colour - its flag's (lib/flagColor) - as asked. The colour
            says whose bar it is, not how good the figure is: the UNDP's tier is the chip below. */}
        <div className="h-2 rounded-full overflow-hidden" style={{ background: SLIM_TRACK }}>
          <div className="h-full rounded-full" style={{ width: `${orZero(country.humanDevelopmentIndex) * 100}%`, background: slimFill(flagColor(country.code) ?? ACCENT) }} />
        </div>
      </div>
      )}

      {/* Continent + government tag row */}
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={`text-[10px] border px-2 py-0.5 rounded-full font-sans ${continentCls}`}
        >
          {country.continent}
        </span>
        <span className="text-[10px] text-muted-foreground font-sans px-2 py-0.5 rounded-full border border-border/60 bg-muted/40 truncate max-w-[140px]">
          {country.governmentType.length > 22
            ? country.governmentType.slice(0, 22) + "…"
            : country.governmentType}
        </span>
        {/* In line with the chips before them: pushed to the right edge, they wrapped to a row of their own and sat indented. */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {has(country.humanDevelopmentIndex) && (
          <span
            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full ${hdiBg}`}
            title={hdiTitle(country.humanDevelopmentIndex)}
          >
            HDI {country.humanDevelopmentIndex}
          </span>
          )}
          {ext?.cpiScore != null && (
            <span
              className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-border text-foreground"
              title="Transparency International's Corruption Perceptions Index: 0 to 100, higher is cleaner"
            >
              CPI {ext.cpiScore}
            </span>
          )}
        </div>
      </div>
      {/* What the country's people are given free or covered for, where a body publishes it. */}
      <ServiceBadges code={country.code} className="mt-2" />
    </article>
  );
}
