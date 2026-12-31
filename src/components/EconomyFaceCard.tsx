/**
 * An economy's face card: its flag behind it, its GDP and growth, its prices, jobs and debt, and its GDP beside the largest of
 * its kind. The Economies page's own card, in a file of its own so that a reader can place the same one on the Dashboard.
 */
import { TrendDown, TrendUp } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import type { Economy } from "../data/economiesData";
import { LARGEST_GDP, WORLD_GDP_T, economyCode, economyFlag, fmtUsdT, getCurrencyDisplay, isGroup, limitedLabel, rateLabel, ratingColor, statusOf } from "../lib/economyFace";
import { flagColor } from "../lib/flagColor";
import { usdFromBillions } from "../lib/money";
import { has, na } from "../lib/na";
import { figureText } from "./FigureText";
import { FollowStar } from "./FollowStar";
import { SLIM_TRACK, slimFill } from "./SlimBars";

export function EconomyFaceCard({ economy, onOpen }: { economy: Economy; /** Opens the economy's window. */ onOpen: () => void }) {
  return (
    <article
      onClick={onOpen}
      className="cs-glow-card modal-tile relative overflow-hidden rounded-xl p-2 pl-3.5 cursor-pointer focus-within:ring-2 focus-within:ring-ring transition-all duration-200 hover:scale-[1.01] flex-1 min-w-0"
      // Lit in its flag's colour when pointed at, as every card is.
      style={{ "--glow": (economyCode(economy) && flagColor(economyCode(economy)!)) || undefined } as React.CSSProperties}
      title={statusOf(economy).detail}
    >
      {/* Its flag behind the whole card, dimmed, as the country and state cards have theirs: under the inflation tab and everything written on the card. */}
      {economyFlag(economy) && (
        <img
          src={economyFlag(economy)!}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover card-flag scale-105 select-none pointer-events-none"
          onError={(e) => (e.currentTarget.style.display = "none")}
        />
      )}

      {/* The degree of inflation the economy is at, as a coloured tab down the card's left side - the edge the
          Worldview's pillars have. A strip, not a shadow: the card's own shadow is set !important and would win. */}
      <div aria-hidden className="absolute inset-y-0 left-0 w-[3px] pointer-events-none" style={{ background: statusOf(economy).edge }} />
      <div className="relative">
      <div className="flex items-start justify-between mb-1">
        <div>
          {/* What it is stands under its name where the card has no room for both on one line. */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 mb-0.5">
            <h2 className="text-base font-semibold font-sans text-foreground leading-tight">
              {/* The card opens on a click anywhere; for the keyboard and screen readers, on its name. */}
              <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(); }} className="text-left cursor-pointer focus-visible:outline-none">
                {economy.name}
              </button>
            </h2>
            {economy.creditRating && (
              <span
                className={`text-xs border px-1.5 py-px rounded-full font-mono font-semibold ${ratingColor(economy.creditRating)}`}
              >
                {economy.creditRating}
              </span>
            )}
            <span className="text-xs text-muted-foreground border border-border px-1.5 py-px rounded-full font-sans">
              {economy.entityType}
            </span>
            {/* The degree the hue stands for, in words. */}
            <span className={`text-xs font-semibold px-1.5 py-px rounded-full font-sans ${statusOf(economy).chip}`} title={statusOf(economy).detail}>
              {statusOf(economy).label}
            </span>
            {economy.limitedData && (
              <span
                className="text-xs border border-amber-600/40 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 px-1.5 py-px rounded-full font-sans"
                title="Built from what the World Bank, the IMF and UN Comtrade publish; no credit rating or maritime profile. Open the card for details."
              >
                {limitedLabel(economy)}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground font-sans leading-tight">
            {getCurrencyDisplay(
              economy.currencyCode,
              economy.currencyName,
            )}
            {has(economy.interestRate) &&
              ` · ${rateLabel(economy)}: ${economy.interestRate}%`}
          </p>
        </div>
        <div className="text-right shrink-0">
          {/* Followed with a star, as a city is, as asked: kept in this browser, and on the bar of what is followed. */}
          <div className="flex items-center justify-end gap-2">
            <FollowStar
              id={`economy:${economy.id}`}
              name={economy.name}
              to={`/dashboard/economies?open=${economy.id}`}
              sub={economy.entityType}
              flag={economyCode(economy) ?? undefined}
            />
            <p className="text-lg font-bold font-mono text-secondary leading-tight">
              {figureText(na(economy.gdpTrillions, fmtUsdT))}
            </p>
          </div>
          {has(economy.gdpGrowthRate) && (
            <p
              className={`text-xs font-mono flex items-center gap-0.5 justify-end ${economy.gdpGrowthRate >= 0 ? "text-success" : "text-destructive"}`}
            >
              {economy.gdpGrowthRate >= 0 ? (
                <TrendUp size={10} weight="bold" />
              ) : (
                <TrendDown size={10} weight="bold" />
              )}
              {economy.gdpGrowthRate >= 0 ? "+" : ""}
              {economy.gdpGrowthRate}%
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-0.5 mb-1.5">
        <div>
          <p className="text-[11px] text-muted-foreground font-sans">
            GDP/Capita
          </p>
          <p className="text-sm font-bold font-mono text-foreground leading-tight">
            {figureText(na(economy.gdpPerCapita, (v) => `$${v.toLocaleString()}`))}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground font-sans">
            Inflation
          </p>
          <p
            className={`text-sm font-bold font-mono leading-tight ${has(economy.inflationRate) ? "text-foreground" : "text-muted-foreground"}`}
          >
            {figureText(na(economy.inflationRate, (v) => `${v}%`))}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground font-sans">
            Unemployment
          </p>
          <p className="text-sm font-bold font-mono text-foreground leading-tight">
            {figureText(na(economy.unemploymentRate, (v) => `${v}%`))}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground font-sans">
            Debt/GDP
          </p>
          <p
            className={`text-sm font-bold font-mono leading-tight ${has(economy.debtToGDPRatio) ? "text-foreground" : "text-muted-foreground"}`}
          >
            {figureText(na(economy.debtToGDPRatio, (v) => `${v}%`))}
          </p>
        </div>
      </div>

      {/* GDP bar: the economy's own GDP, as asked - it was its share of the world's, which left most bars a sliver. */}
      <div className="mb-1">
        <div className="flex justify-between text-[11px] mb-0.5">
          <span className="text-muted-foreground font-sans">
            GDP
          </span>
          <span className="font-mono text-muted-foreground">
            {na(economy.gdpTrillions, (v) => {
              const pct = (v / WORLD_GDP_T) * 100;
              // The figure itself, and its share of the world's beside it - a real share too small to show at one decimal says so.
              return `${fmtUsdT(v)} · ${pct < 0.1 ? "<0.1%" : `${pct.toFixed(1)}%`} of the world's`;
            })}
          </span>
        </div>
        {/* On the scale of the largest of its kind: the whole track is the GDP of the largest country - or, for a region or a bloc, the largest of those - and the bar is this economy's own. */}
        <div
          className="h-2 rounded-full overflow-hidden"
          style={{ background: SLIM_TRACK }}
          title={`The full bar is ${(isGroup(economy) ? LARGEST_GDP.group : LARGEST_GDP.place).name}${/s$/.test((isGroup(economy) ? LARGEST_GDP.group : LARGEST_GDP.place).name) ? "'" : "'s"} ${fmtUsdT((isGroup(economy) ? LARGEST_GDP.group : LARGEST_GDP.place).gdpTrillions)}, the largest ${isGroup(economy) ? "region or bloc" : "single economy"} listed`}
        >
          {has(economy.gdpTrillions) && (
            <div
              className="h-full rounded-full"
              style={{
                background: slimFill("#0ea5e9"),
                width: `${Math.min(100, (economy.gdpTrillions / (isGroup(economy) ? LARGEST_GDP.group : LARGEST_GDP.place).gdpTrillions) * 100)}%`,
                minWidth: 2,
              }}
            />
          )}
        </div>
      </div>

      {/* ── Inline country economic stats (for Country-type economies) ── */}
      {(economy.entityType === "Country" || economy.entityType === "Territory") &&
        (() => {
          const country = countriesData.find(
            (c) => c.name === economy.name || c.id === economy.id,
          );
          if (!country) return null;
          const stats = [
            {
              label: "GDP Per Capita",
              value: na(country.gdpPerCapita, (v) => `${v.toLocaleString()}`),
              color: "text-foreground",
            },
            {
              label: "GDP Growth",
              value: na(country.gdpGrowth, (v) => `${v > 0 ? "+" : ""}${Number(v.toFixed(2))}%`),
              color:
                country.gdpGrowth >= 0
                  ? "text-success"
                  : "text-destructive",
            },
            {
              label: "Unemployment",
              value: na(country.unemploymentRate, (v) => `${Number(v.toFixed(2))}%`),
              color: "text-foreground",
            },
            {
              label: "Inflation",
              value: na(country.inflationRate, (v) => `${Number(v.toFixed(2))}%`),
              color: "text-foreground",
            },
            {
              label: "Trade Balance",
              value: Number.isFinite(country.tradeBalance)
                ? usdFromBillions(country.tradeBalance, true)
                : "No data",
              color: !Number.isFinite(country.tradeBalance)
                ? "text-muted-foreground"
                : country.tradeBalance >= 0
                  ? "text-success"
                  : "text-destructive",
            },
          ];
          return (
            <div className="mt-2 pt-2 border-t border-border/40">
              <p className="text-[11px] font-bold font-sans text-muted-foreground uppercase tracking-widest mb-1.5">
                Country Economic Stats
              </p>
              <div className="grid grid-cols-5 gap-1">
                {stats.map((s) => (
                  <div
                    key={s.label}
                    className="rounded-md bg-background/50 border border-border/40 px-1.5 py-1 text-center"
                  >
                    <p className="text-[8px] text-muted-foreground font-sans leading-tight mb-0.5">
                      {s.label}
                    </p>
                    <p
                      className={`text-xs font-bold font-mono leading-tight ${s.color}`}
                    >
                      {figureText(s.value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

      {/* Top sectors pills */}
      <div className="flex flex-wrap gap-1 mt-2">
        {economy.topExports.slice(0, 3).map((exp) => (
          <span
            key={exp}
            className="text-xs bg-secondary/10 text-secondary border border-secondary/20 px-1.5 py-px rounded-full font-sans"
          >
            {exp}
          </span>
        ))}
        {economy.topExports.length > 3 && (
          <span className="text-xs text-muted-foreground border border-border px-1.5 py-px rounded-full font-sans">
            +{economy.topExports.length - 3} more
          </span>
        )}
        {economy.topExports.length === 0 && (
          <span className="text-xs text-muted-foreground font-sans py-px">
            {economy.noFiguresReason ??
              (economy.dataSources
                ? `Figures from ${economy.dataSources[0].label.split(" — ")[0]}; no trade by product`
                : "Exports not reported to UN Comtrade since 2020")}
          </span>
        )}
      </div>
      </div>
    </article>
  );
}
