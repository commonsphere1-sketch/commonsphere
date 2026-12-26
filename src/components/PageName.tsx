import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PAGE_ABOUT_ID, pageAbout } from "../lib/pageTitle";
import { SiteMark } from "./SiteMark";

/**
 * What the page holds, beside its name, as asked: clear of the calendar button at the right, and under the name where there is
 * no room. The name points at it, so a screen reader says it when the keyboard lands there on arriving (DashboardLayout).
 * `hidden` leaves it to the screen reader alone, for the Dashboard, which has no name written at its top to stand beside.
 */
export function PageAbout({ hidden = false }: { hidden?: boolean }) {
  const about = pageAbout(useLocation().pathname);
  return about ? (
    <p id={PAGE_ABOUT_ID} className={hidden ? "sr-only" : "flex-1 basis-80 min-w-0 max-w-3xl md:pr-10 text-xs font-sans leading-snug text-muted-foreground"}>
      {about}
    </p>
  ) : null;
}

/** The top of a page: the site's globe on the left of the page's name, as asked, and the page's description beside it. */
export function PageName({ children }: { children: ReactNode }) {
  const about = pageAbout(useLocation().pathname);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3" aria-describedby={about ? PAGE_ABOUT_ID : undefined}>
        <SiteMark />
        {children}
      </h1>
      <PageAbout />
    </div>
  );
}
