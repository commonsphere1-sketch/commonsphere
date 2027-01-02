/**
 * What is openly published of where a government's money goes, for a country
 * no full breakdown by function is held for: the shares that go on education
 * and on health, beside the world's where the World Bank gives one, and what
 * it spends in all. Each has its own year.
 */
import { BUDGET_SOURCES, WORLD_SPENDING_PARTS, type SpendingParts as Parts } from "../data/countryBudget";
import { ChartNote, MeasureBars } from "./ModalCharts";
import { SourceLink } from "./SourceLink";

const pct = (v: number) => `${v.toFixed(1)}%`;

export function SpendingParts({ parts, name }: { parts: Parts; name: string }) {
  const rows = (["education", "health"] as const).flatMap((k) => {
    const p = parts[k];
    const w = WORLD_SPENDING_PARTS[k];
    return p ? [{ label: k === "education" ? "On education" : "On health", value: p.v, text: pct(p.v), sub: p.y, color: k === "education" ? "#3b82f6" : "#06b6d4", world: w ? { value: w.v, text: pct(w.v) } : null }] : [];
  });
  const sources = [...(["education", "health"] as const).flatMap((k) => (parts[k] ? [BUDGET_SOURCES[k]] : [])), ...(parts.total ? [parts.total.by === "oecd" ? BUDGET_SOURCES.totalOecd : BUDGET_SOURCES.totalMpo] : [])];
  return (
    <div>
      {rows.length > 0 && <MeasureBars label={`What the government of ${name} spends on, % of all its spending`} rows={rows} max={40} />}
      <ChartNote className="mt-2">
        {rows.length > 0 ? "Each a share of all the government spends. " : ""}
        {parts.total ? `It spent ${pct(parts.total.v)} of GDP in all in ${parts.total.y}. ` : ""}
        No source the site may use gives a full breakdown by function for {name}.
      </ChartNote>
      <SourceLink sources={sources} className="mt-2" />
    </div>
  );
}
