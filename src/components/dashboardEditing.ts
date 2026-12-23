/** What the Dashboard's board (DashboardBoard) and its controls (DashboardEdit) share. */
import type { PointerEvent } from "react";
import { countriesData } from "../data/countriesData";
import { economiesData } from "../data/economiesData";
import { usStatesData } from "../data/statesData";
import { sectionName, type Block, type Width } from "../lib/dashboardLayout";

/** The height of the bar each card has over it while the page is being arranged, in pixels. */
export const EDIT_BAR = 40;

/** What the board lets a card's bar do. */
export type Edit = {
  blocks: Block[];
  /** Wide enough for the cards to be sized. */
  wide: boolean;
  /** The room across, in pixels. */
  across: number;
  moveTo: (id: string, to: number) => void;
  /** A height of null is "as tall as what it holds". */
  size: (id: string, to: { w?: Width; h?: number | null }) => void;
  remove: (id: string) => void;
  startDrag: (e: PointerEvent<HTMLElement>, id: string) => void;
};

/** The place a map is of: a country by its code, or a US state by its own. */
export const mapPlace = (ref: string): { kind: "country" | "state"; id: string; name: string; code: string } | null => {
  const [kind, code] = ref.split(":");
  if (kind === "country") {
    const c = countriesData.find((x) => x.code === code);
    return c ? { kind, id: c.id, name: c.name, code: c.code } : null;
  }
  const s = kind === "state" ? usStatesData.find((x) => x.abbreviation === code) : undefined;
  return s ? { kind: "state", id: s.id, name: s.name, code: s.abbreviation } : null;
};

/** A card's name, as its bar and a screen reader have it. A note's is its own, which the board knows. */
export function blockName(b: Block): string {
  if (b.kind === "section") return sectionName(b.ref);
  if (b.kind === "country") return countriesData.find((c) => c.id === b.ref)?.name ?? "A country no longer listed";
  if (b.kind === "state") return usStatesData.find((s) => s.id === b.ref)?.name ?? "A state no longer listed";
  if (b.kind === "economy") return `${economiesData.find((e) => e.id === b.ref)?.name ?? "An economy no longer listed"}: economy`;
  if (b.kind === "map") return `Map of ${mapPlace(b.ref)?.name ?? "a place no longer listed"}`;
  return "Note";
}
