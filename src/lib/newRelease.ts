/**
 * A tab left open while a new release of the site is published still holds the old release's list of parts, and asks for one
 * that is no longer there the first time a page or window needs it. The server now answers that it is not found (vercel.json),
 * where it once sent the home page in its place, marked to be kept for a year; and the tab loads the new release instead of
 * showing an error. Once in ten minutes at most, so that a part that is truly missing cannot reload the page over and over.
 */
const KEY = "cs-new-release";
window.addEventListener("vite:preloadError", (event) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 10 * 60_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // A browser that keeps nothing cannot say whether it has just reloaded: it is left alone.
    return;
  }
  event.preventDefault();
  window.location.reload();
});
export {};
