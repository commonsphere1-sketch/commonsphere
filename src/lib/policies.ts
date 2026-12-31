/**
 * A place's policies in each area of the Policy page, read when its cards are drawn (static/policies, built by
 * build-policies.cjs): each is a law, an order or a programme an open official record names, with its date, what the
 * record says of it and its link. A member of the European Union has the Union's acts in force beside its own.
 *
 * What is under consideration there now - bills, proposals and rules not yet law - is read the same way (static/agenda).
 */
import { useEffect, useState } from "react";
import { AGENDA_COUNTS, EU_MEMBERS, EU_OUTSIDE, POLICY_AREAS, POLICY_COUNTS } from "../data/policyList";

export type PolicyAreaName = (typeof POLICY_AREAS)[number];
/** The record a policy is read from: the keys of POLICY_SOURCES. */
export type PolicyKind = "us-law" | "us-order" | "eu" | "uk" | "cclw" | "wb" | "wbl" | "uis" | "stip" | "glm" | "cia" | "afdc" | "cdc" | "snap";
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
  /** Members of the European Union the act itself says it does not bind. */
  o?: string[];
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
  const outside = EU_OUTSIDE[key];
  const notBound = !outside ? 0 : area ? outside[POLICY_AREAS.indexOf(area)] : outside.reduce((n, x) => n + x, 0);
  return of(key) + (isMember(key) ? of("EU") - notBound : 0);
}

const files = new Map<string, Promise<PlacePolicies>>();
const agendas = new Map<string, Promise<Pending[]>>();
function read<T>(held: Map<string, Promise<T>>, folder: string, key: string): Promise<T> {
  let p = held.get(key);
  if (!p) {
    p = fetch(`/${folder}/${key}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<T>;
    });
    // One that failed is asked for again the next time.
    p.catch(() => held.delete(key));
    held.set(key, p);
  }
  return p;
}
/** A place's policies: undefined while they are read, null where they could not be. */
export function usePolicies(key: string): PlacePolicies | null | undefined {
  const [held, setHeld] = useState<PlacePolicies | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setHeld(undefined);
    const wanted = [POLICY_COUNTS[key] ? key : "", isMember(key) ? "EU" : ""].filter(Boolean);
    Promise.all(wanted.map((k) => read(files, "policies", k)))
      .then((all) => {
        if (!live) return;
        const out: PlacePolicies = {};
        for (const one of all) for (const [a, list] of Object.entries(one) as [PolicyAreaName, Policy[]][]) out[a] = [...(out[a] ?? []), ...list.filter((p) => !p.o?.includes(key))];
        setHeld(out);
      })
      .catch(() => live && setHeld(null));
    return () => {
      live = false;
    };
  }, [key]);
  return held;
}

/** What is under consideration and not yet law: a bill, a proposal or a draft rule. */
export type Pending = {
  k: "us-bill" | "us-rule" | "uk-bill" | "ie-bill" | "eu-prop" | "glm";
  /** Its area; "Government" for how the state itself is run. */
  a: PolicyAreaName | "Government";
  t: string;
  /** Its number, or the body that proposes it. */
  n?: string;
  /** Where it stands. */
  st: string;
  /** The day it got there. */
  d: string;
  /** The day it lapses or closes unless something more is done; it is not shown past it. */
  e?: string;
  s?: string;
  u: string;
};
/** The areas a member stands outside of, but for the acts it joins one by one: the Union's proposals there are not told as its own. */
const APART: Record<string, string[]> = { DK: ["Criminal justice", "Immigration"], IE: ["Criminal justice", "Immigration"] };
/** Whether any record read here lists what is under consideration in a place. */
export const hasAgenda = (key: string) => !!AGENDA_COUNTS[key] || (isMember(key) && !!AGENDA_COUNTS.EU);
/** What is under consideration in a place, the newest first: undefined while it is read, null where it could not be. */
export function useAgenda(key: string): Pending[] | null | undefined {
  const [held, setHeld] = useState<Pending[] | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setHeld(undefined);
    const wanted = [AGENDA_COUNTS[key] ? key : "", isMember(key) ? "EU" : ""].filter(Boolean);
    const today = new Date().toISOString().slice(0, 10);
    Promise.all(wanted.map((k) => read(agendas, "agenda", k)))
      .then((all) => live && setHeld(all.flat().filter((p) => !(p.e && p.e < today) && !(p.k === "eu-prop" && APART[key]?.includes(p.a))).sort((a, b) => b.d.localeCompare(a.d))))
      .catch(() => live && setHeld(null));
    return () => {
      live = false;
    };
  }, [key]);
  return held;
}
/** What it is and where it stands, in a line. */
export const pendingLine = (p: Pending) => [p.k === "glm" ? "Reported by the Law Library of Congress" : p.n, p.st, policyDay(p.d), p.k === "us-rule" && p.e ? `comments to ${policyDay(p.e)}` : ""].filter(Boolean).join(" · ");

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
export const POLICY_GROUPS = ["Laws", "Executive orders", "Policies and programmes", "What the law provides", "European Union law, in force in every member"] as const;
export type PolicyGroup = (typeof POLICY_GROUPS)[number];
export function groupOf(p: Policy): PolicyGroup {
  if (p.k === "us-order") return "Executive orders";
  if (p.k === "wbl" || p.k === "uis") return "What the law provides";
  if (p.k === "eu") return "European Union law, in force in every member";
  if (p.k === "stip" || p.k === "wb" || p.k === "snap" || (p.k === "cclw" && p.n !== "Law") || (p.k === "afdc" && p.n === "State incentive")) return "Policies and programmes";
  return "Laws";
}
/** An area's policies in its groups, each group's newest first; the groups that hold none left out. */
export const inGroups = (list: Policy[]) =>
  POLICY_GROUPS.map((g) => [g, list.filter((p) => groupOf(p) === g)] as const).filter(([, l]) => l.length > 0);

/** A day, or a year where the record gives no more. */
export const policyDay = (d: string) =>
  /^\d{4}$/.test(d) ? d : new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** What a policy is and when, in a line. */
export function policyLine(p: Policy): string {
  const d = p.d ? policyDay(p.d) : "";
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
      return `Government programme with ${p.n} of World Bank finance · approved ${d}${p.e ? `, to ${policyDay(p.e)}` : ""}`;
    case "stip":
      return [p.n, p.e ? `${d} to ${p.e}` : `since ${d}`].filter(Boolean).join(" · ");
    case "glm":
      return `Reported by the Law Library of Congress · ${d}`;
    case "wbl":
      return `${p.n} · ${d}`;
    case "uis":
      return `UNESCO Institute for Statistics · ${d}`;
    case "cdc":
      return [p.n, d && `in force since ${d}`].filter(Boolean).join(" · ") || "State law, as the CDC reads it";
    case "cia":
      return `As the World Factbook had it in ${d}`;
    default:
      return p.n ?? "";
  }
}
