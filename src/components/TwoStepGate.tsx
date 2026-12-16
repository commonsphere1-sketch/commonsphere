/**
 * The second step of signing in, as asked: once a member has turned on
 * two-step sign-in, the password (or the emailed link) is not enough - this
 * window asks for the code from their authenticator app before the account
 * opens. It is drawn by AuthProvider whenever the session has signed in with
 * the first step alone, whatever way it signed in, and it cannot be closed
 * except by giving the code or signing out.
 *
 * It is the sign-in window's own shape: the site's glass, its name at the top
 * left, the way out at the top right.
 */
import { useEffect, useRef, useState } from "react";
import { SignOut } from "@phosphor-icons/react";
import { WindowTitle } from "./WindowTitle";
import { cleanCode, giveSignInCode, isCode } from "@/lib/twoStep";

const inputClass =
  "w-full modal-tile border border-border/60 rounded-lg px-3 py-2 text-lg tracking-[0.4em] text-center font-mono text-foreground placeholder:text-muted-foreground placeholder:tracking-normal placeholder:text-sm placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-secondary/50";

export function TwoStepGate({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isCode(code)) return setError("Enter the 6 digits the app shows.");
    setBusy(true);
    setError("");
    const r = await giveSignInCode(cleanCode(code));
    setBusy(false);
    // On success the session itself changes, and the provider takes this window away.
    if (!r.ok) {
      setError(r.message);
      setCode("");
      field.current?.focus();
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center z-[110] p-4 sm:p-6 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Two-step sign-in"
        className="rounded-2xl p-8 w-full max-w-sm max-h-[90vh] relative animate-fade-in modal-glass border overflow-y-auto flex flex-col"
      >
        <WindowTitle className="!-mx-8 !-mt-8 !-top-8 !mb-2 !px-8" title="Two-step sign-in">
          <button
            type="button"
            onClick={onSignOut}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            aria-label="Sign out instead"
            title="Sign out instead"
          >
            <SignOut size={18} />
          </button>
        </WindowTitle>
        <form onSubmit={submit} className="pt-2 space-y-3" noValidate>
          <p className="text-sm text-muted-foreground font-sans leading-relaxed">
            {email ? (
              <>
                <span className="text-foreground font-semibold">{email}</span> has two-step sign-in on.{" "}
              </>
            ) : null}
            Enter the 6-digit code your authenticator app shows for CommonSphere.
          </p>
          <input
            ref={field}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.slice(0, 9));
              setError("");
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="6-digit code"
            aria-label="The code from your authenticator app"
            className={inputClass}
          />
          {error && <p className="text-xs text-destructive font-sans">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full px-4 py-2 rounded-lg text-sm font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Checking…" : "Continue"}
          </button>
          <p className="text-[11px] text-muted-foreground font-sans leading-snug">
            Lost the phone with the app? Add CommonSphere to a new app with the setup key you kept when you turned this on. Without
            it, write to the site from its Terms &amp; Policies page, from this account's email address.
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-sans text-muted-foreground hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
          >
            Sign out instead
          </button>
        </form>
      </div>
    </div>
  );
}
