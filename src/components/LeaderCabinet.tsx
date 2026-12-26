/**
 * LeaderCabinet.tsx
 * The Cabinet tab of a leader's window on the World Leaders page, as asked: the politicians nearest to a leader in the
 * country's government, then the rest of its cabinet, each with the post and the day it began.
 *
 * From static/cabinets/<code>.json (build-cabinets.cjs), where a person is kept only if two records agree on the person and
 * the post. Whoever could not be confirmed is counted, never shown, and the leader is not listed beside themself.
 */
import { useEffect, useState } from "react";
import { ArrowSquareOut, UsersThree } from "@phosphor-icons/react";
import { SourceLink } from "./SourceLink";
import { WIKI_ARTICLES } from "../data/wikiArticles";

interface Minister {
  n: string;
  /** Each post, and the day, the month or the year it began, where the records give it. */
  p: [post: string, since?: string][];
  /** The title of the person's own article in Wikipedia. */
  a?: string;
  /** Holds one of the offices nearest to a leader. */
  c?: 1;
}
interface Cabinet {
  read: string;
  /** The day the official list was last changed; null for a government read from two reports. */
  updated: string | null;
  listed: number;
  left: number;
  sources: { label: string; url: string }[];
  people: Minister[];
}

const FILES = new Map<string, Promise<Cabinet | null>>();
const load = (code: string) => {
  if (!FILES.has(code))
    FILES.set(
      code,
      fetch(`/cabinets/${code}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<Cabinet>) : null))
        .catch(() => null),
    );
  return FILES.get(code)!;
};

/** "2026-12-10" is "10 Dec 2026", "2026-12" is "Dec 2026" and "2026" is itself. */
const day = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  if (!m) return iso;
  return new Date(y, m - 1, d || 1).toLocaleDateString("en-GB", { ...(d ? { day: "numeric" } : {}), month: "short", year: "numeric" });
};
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function People({ list }: { list: Minister[] }) {
  return (
    <ul>
      {list.map((p) => (
        <li key={p.n} className="py-2.5 first:pt-0 last:pb-0 border-b border-border/40 last:border-b-0">
          {p.a ? (
            <a
              href={`https://en.wikipedia.org/wiki/${encodeURIComponent(p.a.replace(/ /g, "_"))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-semibold font-sans text-foreground hover:underline underline-offset-2 inline-flex items-center gap-1"
            >
              {p.n}
              <ArrowSquareOut size={10} className="text-muted-foreground shrink-0" aria-hidden />
              <span className="sr-only">(opens their Wikipedia article in a new tab)</span>
            </a>
          ) : (
            <p className="text-[13px] font-semibold font-sans text-foreground">{p.n}</p>
          )}
          {p.p.map(([post, since]) => (
            <div key={post} className="flex items-baseline justify-between gap-3 mt-0.5">
              <p className="text-xs font-sans text-muted-foreground leading-snug">{post}</p>
              {since && <p className="text-[10px] font-mono text-muted-foreground whitespace-nowrap shrink-0">since {day(since)}</p>}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

const Head = ({ children }: { children: string }) => (
  <h3 className="text-xs font-bold font-sans text-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
    <span className="p-1.5 rounded-md border border-border bg-muted text-muted-foreground shrink-0 inline-flex">
      <UsersThree size={13} weight="fill" />
    </span>{" "}
    {children}
  </h3>
);

export default function LeaderCabinet({ id, name, code }: { id: string; name: string; code: string }) {
  const [cabinet, setCabinet] = useState<Cabinet | null | undefined>(undefined);
  useEffect(() => {
    let on = true;
    setCabinet(undefined);
    load(code).then((c) => on && setCabinet(c));
    return () => {
      on = false;
    };
  }, [code]);

  if (cabinet === undefined) return <p className="text-xs font-sans text-muted-foreground py-4" role="status">Reading the cabinet…</p>;
  const article = WIKI_ARTICLES[id]?.title;
  const people = (cabinet?.people ?? []).filter((p) => (p.a && article ? p.a !== article : fold(p.n) !== fold(name)));
  if (!cabinet || !people.length)
    return (
      <div className="modal-tile rounded-lg p-4">
        <Head>Cabinet</Head>
        <p className="text-[13px] font-sans text-foreground/90 leading-relaxed">
          No member of the country's government could be confirmed in two records, so none is listed.
        </p>
      </div>
    );
  /* The White House's page gives no day of its last change, so for it the two days are the same. */
  const changed = cabinet.updated && cabinet.updated !== cabinet.read ? `, last changed on ${day(cabinet.updated)},` : "";
  const near = people.filter((p) => p.c);
  const rest = people.filter((p) => !p.c);
  return (
    <>
      {near.length > 0 && (
        <div className="modal-tile rounded-lg p-4">
          <Head>Closest to the leader</Head>
          <p className="text-xs font-sans text-muted-foreground leading-relaxed mb-3">
            The offices nearest to {name} in the government: the deputies, then foreign affairs, finance, defense, the interior and justice.
          </p>
          <People list={near} />
        </div>
      )}
      {rest.length > 0 && (
        <div className="modal-tile rounded-lg p-4">
          <Head>{near.length ? "The rest of the cabinet" : "Cabinet"}</Head>
          <People list={rest} />
        </div>
      )}
      <div className="modal-tile rounded-lg p-4">
        <p className="text-xs font-sans text-muted-foreground leading-relaxed">
          {cabinet.updated ? (
            <>
              Each person is listed only where two records agree on the person and the post, read on {day(cabinet.read)}.{" "}
              {cabinet.left > 0
                ? `${cabinet.left} of the ${cabinet.listed} posts on the official list${changed} could not be confirmed that way and ${cabinet.left === 1 ? "is" : "are"} left out, so this is not the whole cabinet.`
                : `Every post on the official list${changed} was confirmed.`}
            </>
          ) : (
            <>The government took office after the official lists were last changed, so it is given as two reports of its swearing-in agree, read on {day(cabinet.read)}.</>
          )}
        </p>
        <SourceLink sources={cabinet.sources} className="mt-2" />
      </div>
    </>
  );
}
