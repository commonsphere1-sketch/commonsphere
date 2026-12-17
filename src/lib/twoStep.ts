/**
 * Two-step sign-in, as asked: a code from an authenticator app (Google
 * Authenticator, Microsoft Authenticator, 1Password and the like) after the
 * password or the emailed link - Supabase Auth's TOTP factors.
 *
 * Settings turns it on (start, then confirm with a first code) and off; the
 * gate (TwoStepGate) asks for the code after any sign-in once it is on. What
 * keeps a member's data behind the code is the database's own rule
 * (private.two_step_satisfied, in the migration): without it, the prompt
 * alone could be stepped round by calling the API with the password.
 */
import type { AuthError, Factor } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type TwoStepResult<T = undefined> = { ok: true; value: T } | { ok: false; message: string };

/** The one name the factor is given: a member has one authenticator app here. */
const NAME = "Authenticator app";

/** Plain-language messages for the errors a member can meet here. */
function explain(error: AuthError | null | undefined, fallback: string): { ok: false; message: string } {
  const byCode: Record<string, string> = {
    mfa_verification_failed: "That code is not right. Codes change every 30 seconds: enter the one the app shows now.",
    mfa_verification_rejected: "That code was refused. Enter the one the app shows now.",
    mfa_challenge_expired: "That took too long. Enter the code the app shows now.",
    mfa_totp_enroll_not_enabled: "Two-step sign-in is not switched on for this site yet.",
    mfa_totp_verify_not_enabled: "Two-step sign-in is not switched on for this site yet.",
    insufficient_aal: "Enter your code from the app first: this change needs it.",
    too_many_enrolled_mfa_factors: "This account has too many authenticator apps set up. Turn one off first.",
    over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
    session_not_found: "Your session has ended. Sign in again.",
  };
  const code = error?.code ?? "";
  return { ok: false, message: byCode[code] ?? error?.message ?? fallback };
}

const off = { ok: false as const, message: "Accounts are not available on this site yet." };

/** The account's authenticator app, if one is set up and confirmed; and any left half set up. */
export async function twoStepStatus(): Promise<TwoStepResult<{ on: Factor | null; halfDone: Factor[] }>> {
  if (!supabase) return off;
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error || !data) return explain(error, "Your sign-in settings could not be read.");
  const totp = data.all.filter((f) => f.factor_type === "totp");
  return { ok: true, value: { on: totp.find((f) => f.status === "verified") ?? null, halfDone: totp.filter((f) => f.status !== "verified") } };
}

/** Starts setting up the app: what to scan, and the key to type in by hand. Any earlier half-finished setup is cleared first. */
export async function startTwoStep(): Promise<TwoStepResult<{ factorId: string; qr: string; secret: string }>> {
  if (!supabase) return off;
  const status = await twoStepStatus();
  if (status.ok) for (const f of status.value.halfDone) await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: NAME });
  if (error || !data || data.type !== "totp") return explain(error, "Two-step sign-in could not be started.");
  return { ok: true, value: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

/** Confirms the setup with a first code from the app: from then on the code is asked for at every sign-in. */
export async function confirmTwoStep(factorId: string, code: string): Promise<TwoStepResult> {
  if (!supabase) return off;
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return error ? explain(error, "The code could not be checked.") : { ok: true, value: undefined };
}

/** Drops a setup that was started and not finished, or turns two-step sign-in off (which needs this session's code). */
export async function removeTwoStep(factorId: string): Promise<TwoStepResult> {
  if (!supabase) return off;
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return explain(error, "Two-step sign-in could not be turned off.");
  // The session still says the code was given; a fresh one says what is true now.
  await supabase.auth.refreshSession();
  return { ok: true, value: undefined };
}

/** Whether this session has signed in with the password or link alone, on an account that has the app set up. */
export async function codeStillNeeded(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return !!data && data.currentLevel === "aal1" && data.nextLevel === "aal2";
}

/** The second step of signing in: the code from the app. */
export async function giveSignInCode(code: string): Promise<TwoStepResult> {
  if (!supabase) return off;
  const status = await twoStepStatus();
  if (!status.ok) return status;
  if (!status.value.on) return { ok: false, message: "No authenticator app is set up on this account." };
  return confirmTwoStep(status.value.on.id, code);
}

/** A code as typed: digits only, spaces and dashes taken out. */
export const cleanCode = (s: string) => s.replace(/[\s-]/g, "");
export const isCode = (s: string) => /^\d{6}$/.test(cleanCode(s));
