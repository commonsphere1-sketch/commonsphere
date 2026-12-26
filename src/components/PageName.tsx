import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { PAGE_ABOUT_ID, pageAbout } from "../lib/pageTitle";
import { SiteMark } from "./SiteMark";

/**
 * What the page holds, for a screen reader: it follows the page's name, so it is met on reading down the page, and the name
 * points at it, so it is said when the keyboard lands there on arriving (DashboardLayout). Never drawn.
 */
export function PageAbout() {
  const about = pageAbout(useLocation().pathname);
  return about ? (
    <p id={PAGE_ABOUT_ID} className="sr-only">
      {about}
    </p>
  ) : null;
}

/** The top of a page: the site's globe on the left of the page's name, as asked, and the page's description for a screen reader. */
export function PageName({ children }: { children: ReactNode }) {
  const about = pageAbout(useLocation().pathname);
  return (
    <>
      <h1 className="text-2xl font-bold font-sans text-foreground flex items-center gap-3" aria-describedby={about ? PAGE_ABOUT_ID : undefined}>
        <SiteMark />
        {children}
      </h1>
      <PageAbout />
    </>
  );
}
