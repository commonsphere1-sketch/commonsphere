/**
 * The mark beside each headlines banner's title, as asked, so that a reader
 * going down a page of them tells one from the next: the icon the side menu
 * gives that subject's page, on a disc of the subject's colour - the hues of
 * the Dashboard's tabs (countries indigo, economies amber, climate green), a
 * step deeper, so that the white icon reads on each in both themes.
 *
 * Found by the banner's title, so that a banner is marked alike on its own
 * page, on the News page and under the Dashboard's explorer. The colour only
 * helps the eye: the title beside it says which it is.
 */
import {
  Bomb,
  Buildings,
  City,
  Cpu,
  Crosshair,
  CurrencyDollar,
  Diamond,
  Factory,
  Flag,
  Gavel,
  Globe,
  GlobeHemisphereEast,
  GlobeHemisphereWest,
  GlobeStand,
  HandHeart,
  Handshake,
  Heartbeat,
  Leaf,
  Lectern,
  Lightbulb,
  Lightning,
  MapPin,
  Megaphone,
  Newspaper,
  RocketLaunch,
  Scales,
  ShieldChevron,
  Snowflake,
  Star,
  Tornado,
  UsersThree,
  Virus,
  Wrench,
  type Icon,
} from "@phosphor-icons/react";

export type HeadlineMark = { icon: Icon; color: string };

/* The narrower title before the wider: "Country and state" before "Country", "Policy and society" before "Policy". */
const MARKS: [RegExp, HeadlineMark][] = [
  [/^your places/i, { icon: Star, color: "#b45309" }],
  [/^US headlines/, { icon: Buildings, color: "#1d4ed8" }],
  [/^country and state/i, { icon: MapPin, color: "#4d7c0f" }],
  [/^country/i, { icon: Globe, color: "#4f46e5" }],
  [/^leaders/i, { icon: Lectern, color: "#7c3aed" }],
  [/^relations/i, { icon: Handshake, color: "#0e7490" }],
  [/^city/i, { icon: City, color: "#be185d" }],
  [/^econom/i, { icon: CurrencyDollar, color: "#b45309" }],
  [/^resources/i, { icon: Diamond, color: "#047857" }],
  [/^industr/i, { icon: Factory, color: "#0369a1" }],
  [/^geopolitics/i, { icon: GlobeHemisphereWest, color: "#4338ca" }],
  [/^policy and society/i, { icon: HandHeart, color: "#1d4ed8" }],
  [/^(policy|politic)/i, { icon: Scales, color: "#a21caf" }],
  [/^unrest/i, { icon: Megaphone, color: "#c2410c" }],
  [/^(climate|environment)/i, { icon: Leaf, color: "#047857" }],
  [/^crime/i, { icon: Gavel, color: "#b91c1c" }],
  [/^world/i, { icon: GlobeStand, color: "#0369a1" }],
  [/^headlines by place/i, { icon: GlobeHemisphereWest, color: "#0369a1" }],
  // ── The News page's conditions and events, in the hues of its history lists, and its continents ──
  [/^defence/i, { icon: ShieldChevron, color: "#9f1239" }],
  [/^government/i, { icon: Scales, color: "#a21caf" }],
  [/^society/i, { icon: UsersThree, color: "#1d4ed8" }],
  [/^migration/i, { icon: HandHeart, color: "#0e7490" }],
  [/^health/i, { icon: Heartbeat, color: "#be185d" }],
  [/^disasters/i, { icon: Tornado, color: "#0f766e" }],
  [/^technology/i, { icon: Lightbulb, color: "#7c3aed" }],
  [/^sociological/i, { icon: UsersThree, color: "#1d4ed8" }],
  [/^security/i, { icon: ShieldChevron, color: "#9f1239" }],
  [/^civil unrest/i, { icon: Megaphone, color: "#b45309" }],
  [/^revolutions/i, { icon: Flag, color: "#7c3aed" }],
  [/^wars/i, { icon: Crosshair, color: "#b91c1c" }],
  [/^terrorism/i, { icon: Bomb, color: "#c2410c" }],
  [/^natural disasters/i, { icon: Tornado, color: "#0f766e" }],
  [/^epidemics/i, { icon: Virus, color: "#0369a1" }],
  [/^antarctica/i, { icon: Snowflake, color: "#64748b" }],
  [/^africa/i, { icon: GlobeHemisphereEast, color: "#a16207" }],
  [/^asia/i, { icon: GlobeHemisphereEast, color: "#be185d" }],
  [/^europe/i, { icon: GlobeHemisphereEast, color: "#1d4ed8" }],
  [/^north america/i, { icon: GlobeHemisphereWest, color: "#0e7490" }],
  [/^oceania/i, { icon: GlobeHemisphereEast, color: "#7c3aed" }],
  [/^south america/i, { icon: GlobeHemisphereWest, color: "#047857" }],
  // ── The Developments page's fields ──
  [/^space/i, { icon: RocketLaunch, color: "#4338ca" }],
  [/^technological/i, { icon: Cpu, color: "#0e7490" }],
  [/^energy/i, { icon: Lightning, color: "#a16207" }],
  [/^breakthroughs/i, { icon: Lightbulb, color: "#7c3aed" }],
  [/^medicine/i, { icon: Heartbeat, color: "#be185d" }],
  [/^military/i, { icon: ShieldChevron, color: "#b91c1c" }],
  [/^the great projects/i, { icon: Wrench, color: "#c2410c" }],
];
/** Every subject together - "Latest headlines" - and any title not named above. */
const ALL: HeadlineMark = { icon: Newspaper, color: "#475569" };

export const headlineMark = (label: string): HeadlineMark => MARKS.find(([title]) => title.test(label))?.[1] ?? ALL;
