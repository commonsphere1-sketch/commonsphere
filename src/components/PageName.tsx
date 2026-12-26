import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PAGE_ABOUT_ID, pageAbout } from "../lib/pageTitle";
import { SiteMark } from "./SiteMark";

/**
 * What the page holds, for a screen reader: it follows the page's name, so it is met on reading down the page, and the name
 * points at it, so it is said when the keyboard lands there on arriving (DashboardLayout). Not drawn, unless the page asks:
 * then it stands beside the name, clear of the calendar button at the right, and under the name where there is no room.
 */
export function PageAbout({ drawn = false }: { drawn?: boolean }) {
  const about = pageAbout(useLocation().pathname);
  return about ? (
    <p id={PAGE_ABOUT_ID} className={drawn ? "flex-1 basis-80 min-w-0 max-w-3xl md:pr-10 text-xs font-sans leading-snug text-muted-foreground" : "sr-only"}>
      {about}
    </p>
  ) : null;
}

/** The top of a page: the site's globe on the left of the page's name, as asked, and the page's description: for a screen reader, or beside the name for everyone where `described`. */
export function PageName({ children, described = false }: { children: ReactNode; described?: boolean }) {
  const about = pageAbout(useLocation().pathname);
  const head = (
    <>
      <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3" aria-describedby={about ? PAGE_ABOUT_ID : undefined}>
        <SiteMark />
        {children}
      </h1>
      <PageAbout drawn={described} />
    </>
  );
  return described ? <div className="flex flex-wrap items-center gap-x-5 gap-y-2">{head}</div> : head;
}
