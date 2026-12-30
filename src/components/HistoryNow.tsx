/**
 * Where a country's history has come to, on the History page: its laws, its politics and its culture as they stand now,
 * beside the line that leads to them - its legal system and constitution, how it is governed and how free its records
 * hold it to be since 1789, and its languages, religions and World Heritage. Each figure and each sentence is its
 * source's own: the CIA World Factbook (static/law, data/countryPeople), V-Dem (data/regimes, static/elections/history)
 * and the United Nations (data/countryUn).
 */
import { type ReactNode, useEffect, useState } from "react";
import { Bank, Palette, Scales } from "@phosphor-icons/react";
import { countriesData } from "../data/countriesData";
import { COUNTRY_LAW_HELD, COUNTRY_LAW_SOURCES, type CountryLawFile } from "../data/countryLaw";
import { COUNTRY_PEOPLE, COUNTRY_PEOPLE_SOURCES, type Shares } from "../data/countryPeople";
import { COUNTRY_UN, COUNTRY_UN_SOURCES } from "../data/countryUn";
import { REGIME_SOURCE, REGIME_TYPES, REGIMES } from "../data/regimes";
import { ELECTION_HISTORY_INDEX } from "../data/electionHistory";
import { LIVING_DARK, LIVING_LIGHT } from "../lib/livingScore";
import { useTheme } from "../contexts/ThemeContext";
import { legible } from "../lib/legible";
import { SourceLink } from "./SourceLink";

type Regimes = [from: number, to: number, type: 0 | 1 | 2 | 3][];
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A file of the site's own, read once a country is chosen: null while it is read, or where there is none. */
function useFile<T>(url: string | null): T | null {
  const [held, setHeld] = useState<{ url: string; got: T } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url)
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<T>) : null))
      .then((got) => live && got && setHeld({ url, got }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);
  return held && held.url === url ? held.got : null;
}

function Card({ icon, ink, title, children, sources }: { icon: ReactNode; ink: string; title: string; children: ReactNode; sources: { label: string; url: string }[] }) {
  const { theme } = useTheme();
  return (
    <section className="modal-tile rounded-xl p-4 min-w-0 flex flex-col">
      <div className="flex items-center gap-2.5 mb-3">
        <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ color: legible(ink, theme === "light"), background: `color-mix(in srgb, ${ink} 14%, transparent)` }} aria-hidden>
          {icon}
        </span>
        <h3 className="text-sm font-bold font-sans text-foreground">{title}</h3>
      </div>
      <dl className="flex flex-col gap-2.5">{children}</dl>
      <SourceLink sources={sources} className="mt-auto pt-2" />
    </section>
  );
}
function Fact({ of, children }: { of: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{of}</dt>
      <dd className="text-[12px] font-sans text-foreground/90 leading-relaxed mt-0.5">{children}</dd>
    </div>
  );
}
/** The first few of a line of shares, or the Factbook's own sentence. */
const shares = (s?: Shares) => (!s ? "" : s.parts?.length ? s.parts.slice(0, 4).map(([n, v, under]) => `${n} ${under ? "under " : ""}${v}%`).join(", ") : (s.text ?? "").length > 260 ? "" : (s.text ?? ""));
/** The start of a long sentence of clauses, cut where a clause ends. */
const clauses = (s: string, max = 340) => {
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = cut.lastIndexOf(";");
  return end > 80 ? `${cut.slice(0, end)} …` : `${cut.replace(/\s+\S*$/, "")} …`;
};

/** A country's regimes since 1789 as a strip: each stretch as long as its years. */
function RegimeStrip({ regimes, name }: { regimes: Regimes; name: string }) {
  const { theme } = useTheme();
  const ramp = theme === "light" ? LIVING_LIGHT : LIVING_DARK;
  const ink = (r: number) => ramp[[0, 2, 4, 5][r]];
  const lo = regimes[0][0], hi = regimes[regimes.length - 1][1];
  const met = [...new Set(regimes.map((r) => r[2]))].sort();
  return (
    <div>
      <div className="relative h-3.5 rounded-full overflow-hidden bg-muted/60" role="img" aria-label={`${name}: ${regimes.map(([a, b, t]) => `${a} to ${b}, ${REGIME_TYPES[t].name}`).join("; ")}`}>
        {regimes.map(([a, b, t]) => (
          <span key={a} className="absolute inset-y-0" title={`${a} – ${b}: ${REGIME_TYPES[t].name}`} style={{ left: `${((a - lo) / (hi + 1 - lo)) * 100}%`, width: `calc(${((b + 1 - a) / (hi + 1 - lo)) * 100}% - 1px)`, background: ink(t) }} />
        ))}
      </div>
      <div className="flex justify-between text-[9.5px] font-mono text-muted-foreground mt-0.5" aria-hidden>
        <span>{lo}</span>
        <span>{hi}</span>
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
        {met.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5 text-[10.5px] font-sans text-muted-foreground">
            <span className="w-2 h-2 rounded-full" style={{ background: ink(t) }} aria-hidden />
            {REGIME_TYPES[t].name}
          </span>
        ))}
      </p>
    </div>
  );
}

const HELD = new Set(ELECTION_HISTORY_INDEX.map((r) => r[0]));
export default function HistoryNow({ code, name }: { code: string; name: string }) {
  const law = useFile<CountryLawFile>(COUNTRY_LAW_HELD.has(code) ? `/law/${code}.json` : null);
  const past = useFile<{ regimes: Regimes }>(HELD.has(code) ? `/elections/history/${code}.json` : null);
  const people = COUNTRY_PEOPLE[code];
  const un = COUNTRY_UN[code];
  const c = countriesData.find((x) => x.code === code);
  const regimes = past?.regimes.length ? past.regimes : null;
  const last = REGIMES[code];
  const governed = law?.gov?.type;
  const languages = shares(people?.languages), religions = shares(people?.religions), peoples = shares(people?.ethnic);
  const heritage = c?.worldHeritageCount ?? 0;
  const laws = !!(law?.system || law?.constitution?.history);
  const politics = !!(governed || regimes || un);
  const culture = !!(languages || religions || peoples || heritage);
  if (!laws && !politics && !culture) return null;
  const FACTBOOK = COUNTRY_LAW_SOURCES.factbook;
  return (
    <section aria-label={`${name} today`} className="mb-4">
      <h3 className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2 px-1">What it has come to: {name} today</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {laws && (
          <Card icon={<Scales size={17} weight="fill" />} ink="#b45309" title="Its laws" sources={[FACTBOOK]}>
            {law?.system && <Fact of="Legal system">{sentence(clauses(law.system))}</Fact>}
            {law?.constitution?.history && <Fact of="Constitution">{sentence(clauses(law.constitution.history))}</Fact>}
            {law?.suffrage && <Fact of="Who may vote">{sentence(clauses(law.suffrage, 160))}</Fact>}
          </Card>
        )}
        {politics && (
          <Card icon={<Bank size={17} weight="fill" />} ink="#2563eb" title="Its politics" sources={[...(governed ? [FACTBOOK] : []), ...(regimes || last ? [REGIME_SOURCE] : []), ...(un ? [COUNTRY_UN_SOURCES.members] : [])]}>
            {governed && <Fact of="Government">{sentence(governed)}</Fact>}
            {last && (
              <Fact of={`Regime in ${last[1]}`}>
                {REGIME_TYPES[last[0]].name}, as V-Dem classes it
              </Fact>
            )}
            {regimes && (
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-1">Its regimes, year by year</p>
                <RegimeStrip regimes={regimes} name={name} />
              </div>
            )}
            {un && <Fact of="United Nations">A member since {day(un.admitted)}</Fact>}
          </Card>
        )}
        {culture && (
          <Card icon={<Palette size={17} weight="fill" />} ink="#a21caf" title="Its culture" sources={[...(languages || religions || peoples ? [COUNTRY_PEOPLE_SOURCES.factbook] : []), ...(heritage ? [{ label: "UNESCO World Heritage List", url: "https://whc.unesco.org/en/list/" }] : [])]}>
            {languages && <Fact of={`Languages${people?.languages?.year ? ` · ${people.languages.year}` : ""}`}>{languages}</Fact>}
            {religions && <Fact of={`Religions${people?.religions?.year ? ` · ${people.religions.year}` : ""}`}>{religions}</Fact>}
            {peoples && <Fact of={`Peoples${people?.ethnic?.year ? ` · ${people.ethnic.year}` : ""}`}>{peoples}</Fact>}
            {heritage > 0 && (
              <Fact of="World Heritage">
                {heritage} {heritage === 1 ? "site" : "sites"} on UNESCO's list
              </Fact>
            )}
          </Card>
        )}
      </div>
    </section>
  );
}
