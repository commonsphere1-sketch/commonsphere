/**
 * A place's policies in each area of the Policy page, read when its cards are drawn (static/policies, built by
 * build-policies.cjs): each is a law, an order or a programme an open official record names, with its date, what the
 * record says of it and its link. A member of the European Union has the Union's acts in force beside its own.
 */
import { useEffect, useState } from "react";
import { EU_MEMBERS, POLICY_AREAS, POLICY_COUNTS } from "../data/policyList";

export type PolicyAreaName = (typeof POLICY_AREAS)[number];
/** The record a policy is read from: the keys of POLICY_SOURCES. */
export type PolicyKind = "us-law" | "us-order" | "eu" | "uk" | "cclw" | "wb" | "stip" | "glm" | "cia" | "afdc" | "snap";
export type Policy = {
  k: PolicyKind;
  /** Its title. */
  t: string;
  /** Its number, amount, body or kind, as its record gives it. */
  n?: string;
  /** Its day, or its year where the record gives no more. */
  d?: string;
  /** When it ends, where the record says. */
  e?: string;
  /** What the record says of it. */
  s?: string;
  /** What has changed in it since, by a later law. */
  x?: string;
  u: string;
};
export type PlacePolicies = Partial<Record<PolicyAreaName, Policy[]>>;

const isMember = (key: string) => EU_MEMBERS.includes(key);
/** The key a place's policies are kept under: a country's ISO code, a US state's as "us-ca". */
export const policyKey = (type: "country" | "state", code: string) => (type === "country" ? code.toUpperCase() : `us-${code.toLowerCase()}`);
/** How many policies are held for a place in an area, or in them all. */
export function policyCount(key: string, area?: PolicyAreaName): number {
  const of = (k: string) => {
    const c = POLICY_COUNTS[k];
    return !c ? 0 : area ? c[POLICY_AREAS.indexOf(area)] : c.reduce((n, x) => n + x, 0);
  };
  return of(key) + (isMember(key) ? of("EU") : 0);
}

const files = new Map<string, Promise<PlacePolicies>>();
const read = (key: string) => {
  let p = files.get(key);
  if (!p) {
    p = fetch(`/policies/${key}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<PlacePolicies>;
    });
    // One that failed is asked for again the next time.
    p.catch(() => files.delete(key));
    files.set(key, p);
  }
  return p;
};
/** A place's policies: undefined while they are read, null where they could not be. */
export function usePolicies(key: string): PlacePolicies | null | undefined {
  const [held, setHeld] = useState<PlacePolicies | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setHeld(undefined);
    const wanted = [POLICY_COUNTS[key] ? key : "", isMember(key) ? "EU" : ""].filter(Boolean);
    Promise.all(wanted.map(read))
      .then((all) => {
        if (!live) return;
        const out: PlacePolicies = {};
        for (const one of all) for (const [a, list] of Object.entries(one) as [PolicyAreaName, Policy[]][]) out[a] = [...(out[a] ?? []), ...list];
        setHeld(out);
      })
      .catch(() => live && setHeld(null));
    return () => {
      live = false;
    };
  }, [key]);
  return held;
}

/** Every policy's title, by place and area, for the page's search: read once a search is begun. */
let names: Promise<Record<string, string[]>> | null = null;
export function usePolicyNames(wanted: boolean): Record<string, string[]> | null {
  const [held, setHeld] = useState<Record<string, string[]> | null>(null);
  useEffect(() => {
    if (!wanted || held) return;
    let live = true;
    names ??= fetch("/policies/names.json").then((r) => r.json() as Promise<Record<string, string[]>>);
    names.then(
      (j) => live && setHeld(j),
      () => {
        names = null;
      },
    );
    return () => {
      live = false;
    };
  }, [wanted, held]);
  return held;
}
/** Whether a place has a policy in an area whose title has these words. */
export function namesPolicy(all: Record<string, string[]>, key: string, area: PolicyAreaName, words: string) {
  const i = POLICY_AREAS.indexOf(area);
  return !!all[key]?.[i]?.toLowerCase().includes(words) || (isMember(key) && !!all.EU?.[i]?.toLowerCase().includes(words));
}

/** The groups an area's policies are read in, in their order. */
export const POLICY_GROUPS = ["Laws", "Executive orders", "Policies and programmes", "European Union law, in force in every member"] as const;
export type PolicyGroup = (typeof POLICY_GROUPS)[number];
export function groupOf(p: Policy): PolicyGroup {
  if (p.k === "us-order") return "Executive orders";
  if (p.k === "eu") return "European Union law, in force in every member";
  if (p.k === "stip" || p.k === "wb" || p.k === "snap" || (p.k === "cclw" && p.n !== "Law") || (p.k === "afdc" && p.n === "State incentive")) return "Policies and programmes";
  return "Laws";
}
/** An area's policies in its groups, each group's newest first; the groups that hold none left out. */
export const inGroups = (list: Policy[]) =>
  POLICY_GROUPS.map((g) => [g, list.filter((p) => groupOf(p) === g)] as const).filter(([, l]) => l.length > 0);

const long = (d: string) =>
  /^\d{4}$/.test(d) ? d : new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** What a policy is and when, in a line. */
export function policyLine(p: Policy): string {
  const d = p.d ? long(p.d) : "";
  switch (p.k) {
    case "us-law":
    case "us-order":
      return `${p.n} · signed ${d}`;
    case "uk":
      return `Act of Parliament, ${p.n} · ${d}`;
    case "eu":
      return `${p.n} · adopted ${d}`;
    case "cclw":
      return `${p.n} · ${d}`;
    case "wb":
      return `Government programme with ${p.n} of World Bank finance · approved ${d}${p.e ? `, to ${long(p.e)}` : ""}`;
    case "stip":
      return [p.n, p.e ? `${d} to ${p.e}` : `since ${d}`].filter(Boolean).join(" · ");
    case "glm":
      return `Reported by the Law Library of Congress · ${d}`;
    case "cia":
      return `As the World Factbook had it in ${d}`;
    default:
      return p.n ?? "";
  }
}
