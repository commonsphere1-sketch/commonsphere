/**
 * How the Compare page names and colours its categories, and says a place's
 * standing: shared by the chart of the pinned places and the opened row.
 */
import type { ElementType } from "react";
import { BookOpen, Heart, House, Leaf, ListBullets, Megaphone, Scales, ShieldCheck, SquaresFour, TrendUp, Users } from "@phosphor-icons/react";
import { type Fig, type GroupId, type Measure, MEASURES } from "./compareMeasures";
import type { RankRow } from "./rankRows";

export type View = GroupId | "all";

/** Each category's name, icon and colour: the colours the Policy page gives the same subjects. */
export const LOOK: Record<View, { label: string; icon: ElementType; color: string }> = {
  overview: { label: "Overview", icon: SquaresFour, color: "#f59e0b" },
  all: { label: "All", icon: ListBullets, color: "#737373" },
  economy: { label: "Economy", icon: TrendUp, color: "#a855f7" },
  equality: { label: "Poverty & equality", icon: Scales, color: "#f43f5e" },
  health: { label: "Health", icon: Heart, color: "#ec4899" },
  education: { label: "Education", icon: BookOpen, color: "#eab308" },
  safety: { label: "Safety & justice", icon: ShieldCheck, color: "#a9713f" },
  rights: { label: "Rights & government", icon: Megaphone, color: "#f97316" },
  environment: { label: "Environment", icon: Leaf, color: "#10b981" },
  daily: { label: "Daily life", icon: House, color: "#14b8a6" },
  people: { label: "People", icon: Users, color: "#84cc16" },
};
export const VIEWS = Object.keys(LOOK) as View[];
export const GROUPS = VIEWS.filter((k): k is Measure["group"] => k !== "overview" && k !== "all");
export const BY_ID = new Map(MEASURES.map((m) => [m.id, m]));

export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** Every place's figure on a measure, by one reading of it. */
export function readAll(read: Measure["read"], places: RankRow[]) {
  const figs = new Map<string, Fig>();
  for (const r of places) {
    const f = read(r);
    if (f) figs.set(r.id, f);
  }
  return figs;
}

/** The places a figure can be fairly set against: all of them, or those of its own kind, or none. */
export const comparable = (m: Measure, r: RankRow, places: RankRow[]) => (!m.alike ? places : m.alike === "states" && r.type !== "state" ? [] : places.filter((p) => p.type === r.type));
