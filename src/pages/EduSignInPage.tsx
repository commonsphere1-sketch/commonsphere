import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Globe,
  ArrowLeft,
  GraduationCap,
  EnvelopeSimple,
  CheckCircle,
  ArrowRight,
} from "@phosphor-icons/react";
import {
  checkRateLimit,
  getRateLimitCooldown,
  resetRateLimit,
  sanitizeText,
  validateEmail,
  LIMITS,
} from "../lib/security";
import { useAuth } from "../contexts/AuthContext";
import { oauthProviders } from "../lib/supabase";
import { TERMS_PROBLEM } from "../lib/legal";
import { AgeBlockedNote, BirthDateFields, useBirthDate } from "../components/BirthDate";

const RATE_KEY_EDU_PAGE = "auth:edu:page";

/* Only what the site does today. An earlier list promised API calls,
   shared workspaces, PDF and BibTeX export and archives, none of which
   exist, and credited "200+ universities" with no record behind it. */
const EDU_PERKS = [
  "Every module and dataset, free",
  "Notes, links and voice recordings saved to your account",
  "Pinned countries and states on every device",
  "CSV of the countries table and of charts' figures",
  "No password to remember: sign in from a link we email you",
];

export function EduSignInPage() {
  const navigate = useNavigate();
  const { isConfigured, sendMagicLink, signInWithProvider, user } = useAuth();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const birth = useBirthDate();
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  /** The field an error is about (none for the server's own), and a count so that a repeated error is read out again. */
  const [errorAt, setErrorAt] = useState<"email" | "birth" | "sure" | "terms" | null>(null);
  const [errorTick, setErrorTick] = useState(0);
  const fail = (message: string, at: typeof errorAt = null) => {
    setError(message);
    setErrorAt(at);
    setErrorTick((n) => n + 1);
  };
  const ageProblem = (message: string) => fail(message, message.startsWith("Tick") ? "sure" : "birth");
  // Once the link is sent the form is gone: the keyboard, and a screen reader, go to what replaced it.
  const doneHead = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (submitted) doneHead.current?.focus();
  }, [submitted]);

  /** A provider creates an account as the link does, so it asks the same first: the date of birth and the terms. */
  const withProvider = (p: "google" | "azure") => {
    const age = birth.check();
    if (!age.ok) {
      if (!("under" in age)) ageProblem(age.message);
      return;
    }
    if (!agreed) {
      fail(TERMS_PROBLEM, "terms");
      return;
    }
    void signInWithProvider(p);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Rate limiting: 5 attempts per 15 min
    if (!checkRateLimit(RATE_KEY_EDU_PAGE, 5, 15 * 60 * 1000)) {
      const secs = getRateLimitCooldown(RATE_KEY_EDU_PAGE, 15 * 60 * 1000);
      const mins = Math.ceil(secs / 60);
      fail(`Too many attempts. Please wait ${mins} minute${mins !== 1 ? "s" : ""} and try again.`);
      return;
    }

    // Sanitize + validate
    const sanitized = sanitizeText(email).toLowerCase();
    const emailValidation = validateEmail(sanitized);
    if (!emailValidation.ok) {
      fail(emailValidation.message, "email");
      return;
    }
    if (!sanitized.endsWith(".edu")) {
      fail("Please enter a valid .edu email address.", "email");
      return;
    }

    const age = birth.check();
    if (!age.ok) {
      if ("under" in age) {
        // Turned away: the address is not kept, and nothing was sent.
        setEmail("");
        setError("");
      } else ageProblem(age.message);
      return;
    }
    if (!agreed) {
      fail(TERMS_PROBLEM, "terms");
      return;
    }
    if (!isConfigured) {
      fail("Accounts are not open on this site yet, so no link can be sent.");
      return;
    }
    /* The link is the verification: only someone who can read mail at the
       .edu address can open it. Supabase sends it and creates the account
       on first use. */
    setError("");
    setSending(true);
    const r = await sendMagicLink(sanitized);
    setSending(false);
    if (!r.ok) {
      fail(r.message);
      return;
    }
    resetRateLimit(RATE_KEY_EDU_PAGE);
    setSubmitted(true);
  };

  return (
    <div className="always-dark min-h-screen bg-[#06101f] text-white font-sans flex flex-col">
      {/* Nav */}
      <nav className="h-14 flex items-center px-6 border-b border-slate-800 bg-[#06101f]/90 backdrop-blur-md fixed top-0 inset-x-0 z-50">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-sky-400 transition-colors text-sm mr-4"
        >
          <ArrowLeft size={16} weight="bold" /> Back
        </button>
        <Globe size={20} weight="fill" className="text-sky-400 mr-2" />
        <span className="font-bold text-sm">CommonSphere</span>
        <span className="ml-2 text-slate-600 text-sm">/</span>
        <span className="ml-2 text-emerald-300 text-sm font-semibold">
          Edu Sign-in
        </span>
      </nav>

      <main className="flex-1 pt-14 flex items-center justify-center px-6">
        <div className="max-w-4xl w-full py-16 grid md:grid-cols-2 gap-12 items-center">
          {/* Left: perks */}
          <div>
            <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 rounded-full px-4 py-1.5 text-emerald-400 text-xs font-semibold mb-5">
              <GraduationCap size={13} /> Education Program
            </div>
            <h1
              aria-describedby="page-about"
              className="text-3xl font-bold mb-3"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Free for Students
              <br />& Educators
            </h1>
            <p id="page-about" className="text-slate-400 text-sm mb-6">
              Verify your .edu email and sign in. Every page of CommonSphere is
              free to read; the Student plan, planned to give students and
              educators the Professional plan free while enrolled, is not open yet.
            </p>
            <ul className="space-y-3">
              {EDU_PERKS.map((perk) => (
                <li
                  key={perk}
                  className="flex items-start gap-2.5 text-sm text-slate-300"
                >
                  <CheckCircle
                    size={16}
                    weight="fill"
                    className="text-emerald-400 shrink-0 mt-0.5"
                  />
                  {perk}
                </li>
              ))}
            </ul>

          </div>

          {/* Right: form */}
          <div className="rounded-2xl border border-slate-800 bg-[#0d1f35]/80 p-8">
            {submitted ? (
              <div className="text-center py-4">
                <CheckCircle
                  size={40}
                  weight="fill"
                  className="text-emerald-400 mx-auto mb-4"
                />
                <h2 ref={doneHead} tabIndex={-1} className="text-xl font-bold mb-2 focus:outline-none">
                  Check your inbox
                </h2>
                <p className="text-slate-400 text-sm">
                  We&#39;ve sent a sign-in link to{" "}
                  <span className="text-emerald-300 font-mono text-xs">
                    {email}
                  </span>
                  . Open it to verify the address and sign in. It works once,
                  within the hour.
                </p>
                <button
                  onClick={() => {
                    setSubmitted(false);
                    setEmail("");
                  }}
                  className="mt-6 text-sky-400 hover:text-sky-300 text-sm underline"
                >
                  Use a different email
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-1">
                  <EnvelopeSimple size={18} className="text-emerald-400" />
                  <h2 className="text-base font-semibold">
                    Sign in with .edu email
                  </h2>
                </div>
                <p className="text-slate-400 text-xs mb-6">
                  {user
                    ? `You are signed in as ${user.email}.`
                    : "Enter your institutional email address. We\u2019ll send a link that verifies it and signs you in."}
                </p>
                {birth.blocked ? (
                  <AgeBlockedNote className="text-sm text-slate-300 leading-relaxed border border-slate-700 rounded-lg px-4 py-3" />
                ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div>
                    <label htmlFor="edu-email" className="block text-xs text-slate-400 mb-1.5">
                      Institutional email
                    </label>
                    <input
                      id="edu-email"
                      type="email"
                      aria-invalid={(error && errorAt === "email") || undefined}
                      aria-describedby={error && errorAt === "email" ? "edu-error" : undefined}
                      required
                      value={email}
                      maxLength={LIMITS.EMAIL}
                      onChange={(e) => {
                        if (e.target.value.length <= LIMITS.EMAIL) {
                          setEmail(e.target.value);
                          setError("");
                        }
                      }}
                      placeholder="you@university.edu"
                      className="w-full bg-[#06101f] border border-slate-700 focus:border-emerald-500 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors"
                    />
                    {/* An alert, so a screen reader says it as soon as it shows; drawn afresh each time, so a repeat is said again. */}
                    {error && (
                      <p key={errorTick} id="edu-error" role="alert" className="text-red-400 text-xs mt-1.5">
                        {error}
                      </p>
                    )}
                  </div>
                  <div className="mb-4 space-y-3">
                    <BirthDateFields
                      b={birth}
                      fieldClass="w-full bg-[#06101f] border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-white"
                      legendClass="block text-xs text-slate-400 mb-1.5"
                      noteClass="block text-[11px] text-slate-400 mt-1"
                      checkClass="flex items-start gap-2 text-xs text-slate-300 cursor-pointer"
                      boxClass="mt-0.5 accent-emerald-500 cursor-pointer"
                      errorAt={error && (errorAt === "birth" || errorAt === "sure") ? errorAt : null}
                      errorId="edu-error"
                    />
                  </div>
                  <label className="flex items-start gap-2 mb-4 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-0.5 accent-emerald-500 cursor-pointer"
                    aria-invalid={(error && errorAt === "terms") || undefined}
                    aria-describedby={error && errorAt === "terms" ? "edu-error" : undefined}
                  />
                  <span>
                    I agree to the{" "}
                    <a href="/dashboard/legal#terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                      Terms of Use
                    </a>{" "}
                    and have read the{" "}
                    <a href="/dashboard/legal#privacy" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                      Privacy Policy
                    </a>
                    .
                  </span>
                </label>
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 rounded-xl font-semibold text-sm transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-60"
                  >
                    {sending ? "Sending…" : "Send Verification Link"} <ArrowRight size={14} />
                  </button>
                </form>
                )}
                {/* Only providers switched on for this deployment. The two
                    buttons that used to sit here did nothing. */}
                {isConfigured && !birth.blocked && oauthProviders.some((p) => p === "google" || p === "azure") && (
                  <div className="border-t border-slate-700/60 mt-5 pt-5 text-center">
                    <p className="text-slate-400 text-xs mb-3">Or sign in with</p>
                    <div className="flex gap-3">
                      {oauthProviders.includes("google") && (
                        <button
                          onClick={() => withProvider("google")}
                          className="flex-1 border border-slate-700 hover:border-slate-500 rounded-lg py-2 text-xs font-semibold text-slate-300 hover:text-white transition-all"
                        >
                          Google
                        </button>
                      )}
                      {oauthProviders.includes("azure") && (
                        <button
                          onClick={() => withProvider("azure")}
                          className="flex-1 border border-slate-700 hover:border-slate-500 rounded-lg py-2 text-xs font-semibold text-slate-300 hover:text-white transition-all"
                        >
                          Microsoft
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
