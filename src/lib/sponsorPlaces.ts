/**
 * Which banners a reader is shown, as asked:
 * - a place's window shows the banners booked for that place;
 * - the Dashboard shows its own bookings, and those booked for the states and countries the reader has saved, then
 *   for those whose windows they open most.
 * Only banners whose days have come and not passed are shown (isLive).
 *
 * The windows a reader opens are counted in this browser only (localStorage), and never sent to CommonSphere or to an
 * advertiser. Every reader is sent the same list of banners; the choice among them is made here, on their own device.
 */
import { useEffect, useMemo, useState } from "react";
import { useFollowedTags } from "../components/HeadlinesBanner";
import { isLive, sponsorDay, type Sponsor } from "../components/SponsorBanner";
import { parseStored } from "./security";

const KEY = "cs-place-opens";
const CHANGED = "cs-place-opens";
/** How many places are remembered: the most recently opened. */
const KEEP = 40;
/** How many of the most opened places, after those saved, a Dashboard draws on. */
const MOST = 5;
/** How many banners a place shows, taking turns. */
export const PER_PLACE = 3;

type Opens = Record<string, { n: number; last: number }>;
const read = (): Opens => {
  try {
    const o = parseStored(localStorage.getItem(KEY), "{}");
    return o && typeof o === "object" ? (o as Opens) : {};
  } catch {
    return {};
  }
};

/** A state's or country's window opened ("s:md", "c:FR"): counted in this browser only. */
export function notePlaceOpened(tag: string) {
  try {
    const o = read();
    o[tag] = { n: (o[tag]?.n ?? 0) + 1, last: Date.now() };
    const kept = Object.entries(o)
      .sort((a, b) => b[1].last - a[1].last)
      .slice(0, KEEP);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
    window.dispatchEvent(new Event(CHANGED));
  } catch {
    /* A browser that keeps nothing counts nothing. */
  }
}

/** One of the reader's places: whether they saved it, and how often they have opened its window here. */
export type ReaderPlace = { tag: string; saved: boolean; opened: number };

/** The reader's places, in the order their banners come: those saved first (the most opened of them first), then the five they open most. */
export function useReaderPlaces(): ReaderPlace[] {
  const saved = useFollowedTags();
  const [opens, setOpens] = useState<Opens>(() => read());
  useEffect(() => {
    const on = () => setOpens(read());
    window.addEventListener(CHANGED, on);
    window.addEventListener("storage", on);
    return () => {
      window.removeEventListener(CHANGED, on);
      window.removeEventListener("storage", on);
    };
  }, []);
  return useMemo(() => {
    const mine = [...saved].map((tag) => ({ tag, saved: true, opened: opens[tag]?.n ?? 0 })).sort((a, b) => b.opened - a.opened);
    const most = Object.entries(opens)
      .filter(([tag]) => !saved.has(tag))
      .sort((a, b) => b[1].n - a[1].n || b[1].last - a[1].last)
      .slice(0, MOST)
      .map(([tag, v]) => ({ tag, saved: false, opened: v.n }));
    return [...mine, ...most];
  }, [saved, opens]);
}

/** The banners a place's window shows ("c:CA", "s:md"), or the Dashboard's own ("dash"): those booked for it and live, up to three. */
export const bannersAt = (all: Sponsor[], at: string, day = sponsorDay()) => all.filter((s) => s.at === at && isLive(s, day)).slice(0, PER_PLACE);

/** The banners a reader's Dashboard shows: its own bookings, then up to three from the reader's places, in the reader's order. */
export function bannersForDashboard(all: Sponsor[], reader: ReaderPlace[], day = sponsorDay()): Sponsor[] {
  const theirs = reader.flatMap((p) => bannersAt(all, p.tag, day)).slice(0, PER_PLACE);
  return [...bannersAt(all, "dash", day), ...theirs];
}
