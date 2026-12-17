import { useState } from "react";
import { StyledSelect } from "./StyledSelect";
import { MIN_ACCOUNT_AGE } from "../lib/legal";

/**
 * The age check on every form that can create an account (the sign-up and sign-in-link window, the student page).
 *
 * As the FTC's guidance on COPPA asks of an age screen, it is neutral: it asks for a date of birth, from empty lists that
 * run across every year, rather than a box that says "I am 13 or older" and so tells a child what to answer; it does
 * not say what age is needed before the date is given; and a browser turned away keeps being turned away, so going
 * back and choosing another year does not get round it. A box under the date asks the person to confirm it is theirs.
 *
 * The date is checked here, in the browser, and is neither sent nor kept: only "turned away" is remembered, on this
 * device, and nothing else (no date, no address).
 */

const KEY = "cs-age-check";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Whether this browser was turned away by the age check before. */
export function ageBlocked(): boolean {
  try {
    return localStorage.getItem(KEY) === "under";
  } catch {
    return false;
  }
}

function rememberBlock() {
  try {
    localStorage.setItem(KEY, "under");
  } catch {
    /* storage off: the check still refuses this time */
  }
}

/** Whole years from a date of birth to today. */
export function ageOn(y: number, m: number, d: number, today = new Date()): number {
  const had = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
  return today.getFullYear() - y - (had ? 0 : 1);
}

export type BirthCheck = { ok: true } | { ok: false; message: string } | { ok: false; under: true };

export function useBirthDate() {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [sure, setSure] = useState(false);
  const [blocked, setBlocked] = useState(ageBlocked);

  function check(): BirthCheck {
    if (blocked) return { ok: false, under: true };
    if (!day || !month || !year) return { ok: false, message: "Enter your date of birth." };
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    const date = new Date(y, m - 1, d);
    if (date.getMonth() !== m - 1 || date.getDate() !== d) {
      return { ok: false, message: `${MONTHS[m - 1]} ${y} has no ${d}${d === 31 ? "st" : "th"} day. Check the date.` };
    }
    if (date.getTime() > Date.now()) return { ok: false, message: "Enter your date of birth." };
    if (!sure) return { ok: false, message: "Tick the box to confirm that this is your date of birth." };
    if (ageOn(y, m, d) < MIN_ACCOUNT_AGE) {
      rememberBlock();
      setBlocked(true);
      setDay("");
      setMonth("");
      setYear("");
      setSure(false);
      return { ok: false, under: true };
    }
    return { ok: true };
  }

  return { day, setDay, month, setMonth, year, setYear, sure, setSure, blocked, check };
}

export type BirthDate = ReturnType<typeof useBirthDate>;

/** The date of birth, as three of the site's own lists, and the box that confirms it. */
export function BirthDateFields({
  b,
  fieldClass,
  legendClass = "block text-xs text-muted-foreground font-sans mb-1",
  noteClass = "block text-[11px] text-muted-foreground font-sans mt-1",
  checkClass = "flex items-start gap-2 text-xs font-sans text-foreground cursor-pointer",
  boxClass = "mt-0.5 accent-foreground cursor-pointer",
  errorAt = null,
  errorId,
}: {
  b: BirthDate;
  /** Which part an error shown beside the form is about - the date, or the box that confirms it - and where that error is. */
  errorAt?: "birth" | "sure" | null;
  errorId?: string;
  fieldClass: string;
  legendClass?: string;
  noteClass?: string;
  checkClass?: string;
  boxClass?: string;
}) {
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 111 }, (_, i) => String(thisYear - i));
  return (
    <>
      <fieldset aria-describedby={errorAt === "birth" && errorId ? errorId : undefined}>
        <legend className={legendClass}>Date of birth</legend>
        <div className="grid grid-cols-[1.4fr_0.9fr_1.1fr] gap-2">
          <StyledSelect
            variant="field"
            ariaLabel="Month of birth"
            placeholder="Month"
            value={b.month}
            onValueChange={b.setMonth}
            options={MONTHS.map((name, i) => ({ value: String(i + 1), label: name }))}
            triggerClassName={fieldClass}
          />
          <StyledSelect
            variant="field"
            ariaLabel="Day of birth"
            placeholder="Day"
            value={b.day}
            onValueChange={b.setDay}
            options={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
            triggerClassName={fieldClass}
          />
          <StyledSelect
            variant="field"
            ariaLabel="Year of birth"
            placeholder="Year"
            value={b.year}
            onValueChange={b.setYear}
            options={years.map((y) => ({ value: y, label: y }))}
            triggerClassName={fieldClass}
          />
        </div>
        <span className={noteClass}>Checked here, in your browser: it is not sent to us or kept.</span>
      </fieldset>
      <label className={checkClass}>
        <input
          type="checkbox"
          checked={b.sure}
          onChange={(e) => b.setSure(e.target.checked)}
          className={boxClass}
          aria-invalid={errorAt === "sure" || undefined}
          aria-describedby={errorAt === "sure" && errorId ? errorId : undefined}
        />
        <span>I confirm that this is my date of birth.</span>
      </label>
    </>
  );
}

/** What a browser the check has turned away is shown instead of the form. */
export function AgeBlockedNote({ className = "" }: { className?: string }) {
  return (
    <div role="alert" className={className}>
      Sorry, an account cannot be made here. Every page of CommonSphere can still be read without one.
    </div>
  );
}
