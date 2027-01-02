/**
 * A country's sovereignty, in its window: set out in the CIA World Factbook's
 * own words - whether the place is independent and since when, whose it is if
 * it is not, its constitution, the international courts it answers to, who is
 * a citizen, the places it holds and its forces abroad - with the alliances
 * and blocs it has joined from the site's own list. The Factbook closed in
 * January 2026; the report says so.
 *
 * The safety report that stood with it was taken out of the window as asked.
 */
import { GlobeHemisphereWest } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { ALLIANCES, ALLIANCES_CHECKED, type AllianceKind } from "../data/alliances";
import type { Country } from "../data/countriesData";
import { COUNTRY_REPORT_SOURCES as SRC, SOVEREIGNTY } from "../data/countryReports";
import { ChartNote } from "./ModalCharts";
import { SourceLink } from "./SourceLink";

function Panel({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="modal-tile rounded-lg p-4 mt-4">
      <div className="flex items-start gap-2 mb-3">
        <div className="p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0">{icon}</div>
        <div className="min-w-0">
          <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest">{title}</h3>
          <p className="text-[11px] font-sans text-muted-foreground leading-snug mt-0.5">{sub}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

/** A fact in words: what it is, then the source's wording of it. */
function Told({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-2 border-b border-border last:border-b-0">
      <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{label}</p>
      <div className="text-[12px] font-sans text-foreground leading-relaxed mt-0.5">{children}</div>
    </div>
  );
}

// ── Sovereignty ─────────────────────────────────────────────────────────────

const KINDS: [AllianceKind, string][] = [
  ["Security alliance", "Security"],
  ["Political & regional bloc", "Political"],
  ["Economic & trade bloc", "Economic"],
  ["International agency", "Agencies"],
  ["Human rights body", "Human rights"],
];

export function SovereigntyReport({ country }: { country: Country }) {
  const s = SOVEREIGNTY[country.code];
  if (!s) return null;
  const blocs = ALLIANCES.filter((a) => a.members?.includes(country.code));
  const status = s.dependency ?? country.sovereignStatus ?? country.governmentType;
  const z = s.citizenship;
  return (
    <Panel icon={<GlobeHemisphereWest size={13} weight="fill" />} title="Sovereignty" sub="Whether it governs itself and since when, the courts and bodies it answers to, and what it holds abroad">
      <p className="text-[12px] font-sans text-foreground/90 leading-relaxed mb-2">
        {s.dependency
          ? `${country.name} is not an independent state: the Factbook gives it a dependency status, below.`
          : s.un
            ? `${country.name} is a member state of the United Nations${s.organisations ? `, one of ${s.organisations} international bodies the Factbook lists it as taking part in` : ""}.`
            : `The Factbook does not list the United Nations among the bodies ${country.name} takes part in${s.organisations ? `; it lists ${s.organisations} others` : ""}.`}
      </p>
      <div className="flex flex-col">
        <Told label="Status">{status}</Told>
        {s.independence && <Told label="Independence">{s.independence}</Told>}
        {s.constitution && (
          <Told label="Constitution">
            {s.constitution}
            {s.amendment && <span className="block text-[11px] text-muted-foreground mt-1">Amended: {s.amendment}</span>}
          </Told>
        )}
        {s.internationalLaw && (
          <Told label="International courts">
            {s.internationalLaw}
            <span className="block text-[10px] font-mono text-muted-foreground mt-1">ICJ: the International Court of Justice · ICCt: the International Criminal Court</span>
          </Told>
        )}
        {(z || s.citizenshipNote) && (
          <Told label="Who is a citizen">
            {z ? (
              <ul className="flex flex-col gap-0.5">
                {z.birth && <li>By birth in the country: {z.birth}</li>}
                {z.descent && <li>By descent: {z.descent}</li>}
                {z.dual && <li>Dual citizenship recognised: {z.dual}</li>}
                {z.residency && <li>Residence before naturalisation: {z.residency}</li>}
              </ul>
            ) : (
              s.citizenshipNote
            )}
          </Told>
        )}
        {blocs.length > 0 && (
          <Told label="Alliances and blocs it has joined">
            <div className="flex flex-col gap-1.5 mt-1">
              {KINDS.map(([kind, label]) => {
                const mine = blocs.filter((a) => a.kind === kind);
                if (!mine.length) return null;
                return (
                  <div key={kind} className="flex items-baseline gap-2">
                    <span className="text-[10px] font-mono text-muted-foreground w-20 shrink-0">{label}</span>
                    <span className="flex flex-wrap gap-1">
                      {mine.map((a) => (
                        <a
                          key={a.id}
                          href={a.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`${a.name} - ${a.source.label}`}
                          className="text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded-md border border-border bg-muted text-foreground hover:opacity-80"
                        >
                          {a.short}
                        </a>
                      ))}
                    </span>
                  </div>
                );
              })}
            </div>
          </Told>
        )}
        {s.dependentAreas && <Told label="Places it holds">{s.dependentAreas}</Told>}
        {s.deployments && <Told label="Its forces abroad">{s.deployments}</Told>}
        {s.holiday && <Told label="National day">{s.holiday}</Told>}
      </div>
      <ChartNote className="mt-3">
        Each line is the CIA World Factbook's, as written, from its final edition of January 2026: a change of status, a new constitution or a treaty joined since
        is not in it. The alliances and blocs are the site's own list, each membership checked against the body's page on {ALLIANCES_CHECKED}.
      </ChartNote>
      <SourceLink sources={[SRC.factbook]} className="mt-2" />
    </Panel>
  );
}
