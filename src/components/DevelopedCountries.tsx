/**
 * The most developed countries, as asked, on the Dashboard under its carousel: the Countries page's own cards, in the order the
 * UN Development Programme ranks them on its Human Development Index. The rank over each is the UNDP's, not counted here, so
 * countries it ties share one.
 */
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useLiveCountries } from "../contexts/LiveDataContext";
import { COUNTRY_INDEXES, INDEX_DEFS } from "../data/countryIndexes";
import { useSideways } from "../lib/useSideways";
import { CountryFaceCard } from "./CountryFaceCard";
import { SourceLink } from "./SourceLink";

/** Those the UNDP ranks this high or higher. */
const TOP = 20;
const HDI = INDEX_DEFS.find((d) => d.id === "hdi")!;

export default function DevelopedCountries() {
  const navigate = useNavigate();
  const countries = useLiveCountries();
  const side = useSideways();
  const { ranked, apart } = useMemo(() => {
    const all = countries
      .flatMap((c) => {
        const rank = COUNTRY_INDEXES[c.code.toUpperCase()]?.hdi?.rank;
        return rank && rank <= TOP ? [{ c, rank }] : [];
      })
      .sort((a, b) => a.rank - b.rank || a.c.name.localeCompare(b.c.name));
    // The UNDP ranks a territory too, where it has figures of its own: said below, so that no rank is missing without a word.
    return { ranked: all.filter((x) => !x.c.territory), apart: all.filter((x) => x.c.territory) };
  }, [countries]);

  return (
    <section aria-labelledby="developed-countries" className="min-w-0">
      <div className="flex items-end gap-3 flex-wrap mb-1 px-1">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="developed-countries" className="text-base font-bold font-sans text-foreground">
            The most developed countries
          </h2>
          <p className="text-[11px] font-sans leading-snug text-muted-foreground">
            In the order of the UN Development Programme's Human Development Index for {HDI.years}, which takes health, schooling and income together.
          </p>
        </div>
        <Link to="/dashboard/countries" className="inline-flex items-center gap-1 text-[11px] font-semibold font-sans text-foreground hover:underline underline-offset-2">
          All countries <ArrowRight size={11} weight="bold" aria-hidden />
        </Link>
        {(side.left || side.right) && (
          <div className="flex gap-1.5">
            {([-1, 1] as const).map((by) => (
              <button
                key={by}
                type="button"
                onClick={() => side.step(by)}
                disabled={by < 0 ? !side.left : !side.right}
                aria-label={by < 0 ? "Higher ranked" : "Lower ranked"}
                title={by < 0 ? "Higher ranked" : "Lower ranked"}
                className="flex w-8 h-8 shrink-0 rounded-full border border-border items-center justify-center text-foreground cursor-pointer transition-opacity disabled:opacity-30 disabled:cursor-default"
              >
                {by < 0 ? <CaretLeft size={14} weight="bold" aria-hidden /> : <CaretRight size={14} weight="bold" aria-hidden />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={side.ref} role="group" aria-label="The most developed countries - scrolls sideways" tabIndex={0} className="overflow-x-auto snap-x scroll-px-1 px-1 pt-1 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ol className="flex gap-4 w-max">
          {ranked.map(({ c, rank }) => (
            <li key={c.id} className="w-[17rem] shrink-0 snap-start flex flex-col gap-1">
              <p className="text-[11px] font-mono font-semibold text-muted-foreground px-1">No. {rank}</p>
              <div className="grow grid">
                <CountryFaceCard country={c} onOpen={() => navigate(`/dashboard/countries?open=${encodeURIComponent(c.id)}`)} />
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap px-1">
        <SourceLink sources={[HDI.source]} />
        {apart.length > 0 && (
          <p className="text-[11px] font-sans text-muted-foreground">
            {apart.map((x) => `${x.c.name}, No. ${x.rank}`).join("; ")}, {apart.length > 1 ? "are territories and are" : "is a territory and is"} not among the cards.
          </p>
        )}
      </div>
    </section>
  );
}
