/**
 * LeaderElections.tsx
 * The "Next Election / Mandate" tile of a leader's window: when the country last voted for its legislature and its president,
 * and when it is next to.
 *
 * The days were once typed in by hand and stood after the votes had been held. They are read from data/nextElections.ts
 * (build-next-elections.cjs), where the last election is in two records and the next is the list's; where neither holds the
 * country, or an election does not choose the leader, data/electionCountdowns.ts says so in a line.
 */
import { Clock } from "@phosphor-icons/react";
import { SourceLink } from "./SourceLink";
import { MANDATES, getCountdownBreakdown } from "../data/electionCountdowns";
import { NEXT_ELECTIONS, NEXT_ELECTIONS_READ } from "../data/nextElections";

const KIND = { l: "Legislative election", p: "Presidential election" } as const;
const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d || 1).toLocaleDateString("en-GB", { ...(d ? { day: "numeric" } : {}), month: "long", year: "numeric" });
};
const away = (iso: string) => {
  const b = getCountdownBreakdown(iso);
  if (!b || b.totalDays <= 0) return null;
  const parts = ([[b.years, "year"], [b.months, "month"], [b.weeks, "week"], [b.days, "day"]] as const).filter(([n]) => n > 0).map(([n, w]) => `${n} ${w}${n === 1 ? "" : "s"}`);
  return parts.join(", ");
};

export default function LeaderElections({ id, code }: { id: string; code: string }) {
  const mandate = MANDATES[id];
  const rows = mandate?.alone ? [] : (NEXT_ELECTIONS[code] ?? []);
  if (!mandate && !rows.length) return null;
  return (
    <div className="modal-tile rounded-lg p-4">
      <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
        <span className="p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0 inline-flex">
          <Clock size={13} weight="fill" />
        </span>{" "}
        Next Election / Mandate
      </h3>
      {mandate && (
        <div className={rows.length ? "mb-3" : ""}>
          <p className="text-sm font-semibold text-foreground">{mandate.type}</p>
          <p className="text-xs text-muted-foreground mt-1">{mandate.note}</p>
        </div>
      )}
      {rows.length > 0 && (
        <>
          <div className="space-y-3">
            {rows.map(([kind, last, next]) => {
              const left = next && next.length === 10 ? away(next) : null;
              return (
                <div key={kind}>
                  <p className="text-sm font-semibold text-foreground">{KIND[kind]}</p>
                  <p className="text-xs font-mono text-foreground mt-1">
                    {next ? `Next: ${next.length === 10 ? "" : "due "}${day(next)}` : "Next: no date is set"}
                    {left && <span className="text-muted-foreground"> · {left} away</span>}
                  </p>
                  <p className="text-xs font-mono text-muted-foreground mt-0.5">Last held: {day(last)}</p>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            The next day is the one set, or the latest the law allows: some governments may call the vote sooner. Read on {day(NEXT_ELECTIONS_READ)}.
          </p>
          <SourceLink
            sources={[
              { label: "Wikidata — each election's own record", url: "https://www.wikidata.org/" },
              { label: "Wikipedia — List of next general elections", url: "https://en.wikipedia.org/wiki/List_of_next_general_elections" },
            ]}
            className="mt-2"
          />
        </>
      )}
    </div>
  );
}
