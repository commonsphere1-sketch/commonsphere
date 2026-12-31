/**
 * The Policy page's areas: each one's sign and colours, what it is called at length, and what it is called where there is
 * little room. The page's cards and filters and each place's current agenda (PolicyAgenda) are drawn from it.
 *
 * The colours go with what each area is about, and none of them is blue, as asked.
 */
import type { ElementType } from "react";
import { Bank, BookOpen, City, Desktop, Gavel, HardHat, Heart, Leaf, Lightning, ShieldCheck, SuitcaseRolling, TrendUp, Users, Wrench } from "@phosphor-icons/react";
import { POLICY_AREAS } from "../data/policyList";

export type PolicyCategory = (typeof POLICY_AREAS)[number];
export const CATEGORIES: readonly PolicyCategory[] = POLICY_AREAS;

export type AreaLook = { icon: ElementType; color: string; bg: string; bar: string };
export const CATEGORY_CONFIG: Record<PolicyCategory, AreaLook> = {
  Climate: { icon: Leaf, color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-400/15", bar: "bg-emerald-400" },
  Energy: { icon: Lightning, color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-400/15", bar: "bg-amber-500" },
  Healthcare: { icon: Heart, color: "text-pink-700 dark:text-pink-400", bg: "bg-pink-400/15", bar: "bg-pink-400" },
  Infrastructure: { icon: Wrench, color: "text-orange-700 dark:text-orange-400", bg: "bg-orange-400/15", bar: "bg-orange-400" },
  Urban: { icon: City, color: "text-teal-700 dark:text-teal-400", bg: "bg-teal-400/15", bar: "bg-teal-500" },
  Education: { icon: BookOpen, color: "text-yellow-700 dark:text-yellow-400", bg: "bg-yellow-400/15", bar: "bg-yellow-400" },
  Economy: { icon: TrendUp, color: "text-purple-700 dark:text-purple-400", bg: "bg-purple-400/15", bar: "bg-purple-400" },
  Labor: { icon: HardHat, color: "text-lime-700 dark:text-lime-400", bg: "bg-lime-400/15", bar: "bg-lime-500" },
  "Criminal justice": { icon: Gavel, color: "text-[#7c4a21] dark:text-[#d9ab7e]", bg: "bg-[#a9713f]/15", bar: "bg-[#a9713f]" },
  Immigration: { icon: SuitcaseRolling, color: "text-fuchsia-700 dark:text-fuchsia-400", bg: "bg-fuchsia-400/15", bar: "bg-fuchsia-400" },
  Defense: { icon: ShieldCheck, color: "text-red-700 dark:text-red-400", bg: "bg-red-400/15", bar: "bg-red-400" },
  Technology: { icon: Desktop, color: "text-cyan-700 dark:text-cyan-400", bg: "bg-cyan-400/15", bar: "bg-cyan-400" },
  Social: { icon: Users, color: "text-rose-700 dark:text-rose-400", bg: "bg-rose-400/15", bar: "bg-rose-400" },
};
/** How the state itself is run: elections, courts, the public service. Only what is under consideration is told of it; it has no card. */
export const GOVERNMENT_LOOK: AreaLook = { icon: Bank, color: "text-muted-foreground", bg: "bg-muted", bar: "bg-muted-foreground" };

/** What an area is called on a card no record names a policy for. */
export const AREA_TITLE: Record<PolicyCategory, string> = {
  Climate: "Climate and environment",
  Energy: "Energy",
  Healthcare: "Health",
  Infrastructure: "Infrastructure and economic affairs",
  Urban: "Cities, housing and planning",
  Education: "Education",
  Economy: "The economy and public finances",
  Labor: "Work and labor",
  "Criminal justice": "Crime, police and the courts",
  Immigration: "Immigration and asylum",
  Defense: "Defence",
  Technology: "Technology",
  Social: "Social protection",
};
/** What it is called on a chip. */
export const areaShort = (c: PolicyCategory) => (c === "Infrastructure" ? "Infra" : c);
