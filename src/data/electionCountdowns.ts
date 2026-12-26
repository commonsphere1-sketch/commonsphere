/**
 * The leaders no election renews, or whose office is not the one their country votes for, in a line each; and the count of days
 * to an election. The elections themselves are in nextElections.ts, which is built and checked: those typed in here had passed.
 *
 * `alone`: the country's elections do not bear on this leader's place, so only the line is shown.
 */
export interface Mandate {
  type: string;
  note: string;
  alone?: true;
}

export const MANDATES: Record<string, Mandate> = {
  xi: { type: "Congress of the Chinese Communist Party", note: "The party's congress, held every five years, chooses its leadership. The presidency's limit of two terms was removed in 2018." },
  mbs: { type: "Absolute monarchy", note: "Saudi Arabia holds no elections for its head of government.", alone: true },
  kim: { type: "Hereditary rule", note: "The leadership has passed from father to son. The legislature's elections do not decide it." },
  mbz: { type: "Hereditary monarchies in federation", note: "The Federal Supreme Council of the seven rulers elects the President. There is no public vote for the office.", alone: true },
  mbr: { type: "Hereditary monarchy (Dubai)", note: "Ruler of Dubai since 2006. There is no public vote for the office.", alone: true },
  zelensky: { type: "Elections under martial law", note: "Ukrainian law allows no national election while martial law is in force." },
  frederik: { type: "Constitutional monarchy", note: "The crown is inherited; there is no election for it.", alone: true },
  charles3: { type: "Constitutional monarchy", note: "The crown is inherited; there is no election for it.", alone: true },
  abdullah2: { type: "Constitutional monarchy", note: "The crown is inherited. Jordan elects the lower house of its parliament." },
  tamim: { type: "Hereditary monarchy", note: "The Emir is not elected.", alone: true },
  bolkiah: { type: "Absolute monarchy", note: "Sultan since 1967. There is no election for the office.", alone: true },
  haitham: { type: "Absolute monarchy", note: "The Sultan is not elected. Oman elects a consultative assembly." },
  mswati: { type: "Absolute monarchy", note: "The King is not elected, and holds executive power." },
  leo14: { type: "Conclave", note: "Elected by the cardinals in conclave on 8 May 2025, for life.", alone: true },
  mojtabakhamenei: { type: "Assembly of Experts", note: "The Supreme Leader is chosen by the Assembly of Experts, not by a public vote.", alone: true },
  "diaz-canel": { type: "One-party state", note: "The National Assembly elects the President. The Communist Party is the only legal party." },
  afwerki: { type: "No elections", note: "Eritrea has held no national election since its independence in 1993." },
  guterres: { type: "Term ends 31 December 2026", note: "The General Assembly appoints the Secretary-General on the Security Council's recommendation. Catherine Pollard is appointed caretaker for January and February 2027.", alone: true },
  pollard: { type: "Caretaker, January and February 2027", note: "The General Assembly appoints the Secretary-General on the Security Council's recommendation.", alone: true },
};

/**
 * Returns a structured breakdown of the countdown for display.
 */
export interface CountdownBreakdown {
  years: number;
  months: number;
  weeks: number;
  days: number;
  totalDays: number;
}

export function getCountdownBreakdown(
  nextElection: string | null,
): CountdownBreakdown | null {
  if (!nextElection) return null;
  const now = new Date();
  const target = new Date(nextElection);
  const diff = target.getTime() - now.getTime();
  if (diff <= 0)
    return { years: 0, months: 0, weeks: 0, days: 0, totalDays: 0 };
  const totalDays = Math.ceil(diff / (1000 * 60 * 60 * 24));
  const years = Math.floor(totalDays / 365);
  const rem = totalDays % 365;
  const months = Math.floor(rem / 30);
  const rem2 = rem % 30;
  const weeks = Math.floor(rem2 / 7);
  const days = rem2 % 7;
  return { years, months, weeks, days, totalDays };
}
