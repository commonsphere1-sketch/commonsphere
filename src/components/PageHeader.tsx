/**
 * The head of a page: its name, and beside it a line saying what the page holds.
 *
 * It is the plain header the Countries and Cities pages have always had. The
 * Municipalities, Worldview, Trends, Crime and Dashboard pages opened on a
 * card instead, with a kicker, a paragraph and a figure in very large type;
 * they were brought down to this as asked, so that every page opens the same
 * quiet way. A figure a card showed large is kept, in the line or beside it.
 */
import type { ReactNode } from "react";
import { PageName } from "./PageName";

export function PageHeader({
  title,
  className = "",
}: {
  title: ReactNode;
  /** The line that stood under the name: no longer drawn, as asked (the description is lib/pageTitle's), and kept only so that the pages' calls need not change. */
  children?: ReactNode;
  /** What stood at the right, small - sources, the day they were read, a figure: no longer drawn, as asked. */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-x-6 gap-y-3 ${className}`}>
      <div className="min-w-0">
        {/* The site's globe on the left of the name, and the page's description (lib/pageTitle) beside it, as asked. */}
        <PageName>{title}</PageName>
      </div>
    </div>
  );
}
