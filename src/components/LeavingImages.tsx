/**
 * Asked at sign-out when this browser holds images of the account's notes: they are kept here and nowhere else
 * (lib/noteImages), so on a shared computer they should go, and on one's own they may be the only copy. The reader says
 * which; nothing is removed unasked. Drawn by AuthProvider, in the shape of the sign-in window.
 */
import { useState } from "react";
import { X } from "@phosphor-icons/react";
import { WindowTitle } from "./WindowTitle";
import { clearImagesOf } from "@/lib/noteImages";

export type Leaving =
  /** Signing out: the notes with images here, or null where that could not be checked. */
  | { kind: "ask"; notes: string[] | null; done: (go: boolean) => void }
  /** The account is deleted, but the browser would not give up its images. */
  | { kind: "stuck"; done: () => void };

const quiet =
  "w-full px-4 py-2 rounded-lg text-sm font-semibold border border-border text-foreground hover:bg-muted/60 disabled:opacity-50 cursor-pointer";
const main =
  "w-full px-4 py-2 rounded-lg text-sm font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50 cursor-pointer";

export function LeavingImages({ leaving }: { leaving: Leaving }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stuck = leaving.kind === "stuck";
  const notes = leaving.kind === "ask" ? leaving.notes : null;
  const shut = () => (leaving.kind === "ask" ? leaving.done(false) : leaving.done());

  async function removeAndGo() {
    if (leaving.kind !== "ask" || !leaving.notes) return;
    setBusy(true);
    setError("");
    const gone = await clearImagesOf(leaving.notes);
    setBusy(false);
    if (gone) leaving.done(true);
    else setError("This browser would not remove them. Clear this site's data in the browser's settings instead.");
  }

  const title = stuck ? "Account deleted" : notes ? "Images in this browser" : "Sign out";
  return (
    <div className="fixed inset-0 flex items-center justify-center z-[110] p-4 sm:p-6 bg-black/60 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="rounded-2xl p-8 w-full max-w-sm max-h-[90vh] relative animate-fade-in modal-glass border overflow-y-auto flex flex-col"
      >
        <WindowTitle className="!-mx-8 !-mt-8 !-top-8 !mb-2 !px-8" title={title}>
          <button
            type="button"
            onClick={shut}
            disabled={busy}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
            aria-label={stuck ? "Close" : "Close, and stay signed in"}
            title={stuck ? "Close" : "Close, and stay signed in"}
          >
            <X size={18} />
          </button>
        </WindowTitle>
        <div className="pt-2 space-y-3">
          <p className="text-sm text-muted-foreground font-sans leading-relaxed">
            {stuck
              ? "Your account is deleted, but this browser would not remove the images it keeps for your notes. Clear this site's data in the browser's settings to remove them."
              : notes
                ? `This browser holds the images of ${notes.length === 1 ? "one of your notes" : `${notes.length} of your notes`}. They are kept only here, so once removed they cannot be brought back. On a computer you share, remove them.`
                : "The site could not check whether this browser holds images of your notes. Any it holds stay here until you clear this site's data."}
          </p>
          {error && <p className="text-xs text-destructive font-sans">{error}</p>}
          {leaving.kind === "stuck" ? (
            <button type="button" onClick={shut} className={main}>
              Close
            </button>
          ) : notes ? (
            <>
              <button type="button" onClick={() => void removeAndGo()} disabled={busy} className={main}>
                {busy ? "Removing…" : "Remove them and sign out"}
              </button>
              <button type="button" onClick={() => leaving.done(true)} disabled={busy} className={quiet}>
                Keep them and sign out
              </button>
            </>
          ) : (
            <button type="button" onClick={() => leaving.done(true)} className={main}>
              Sign out
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
