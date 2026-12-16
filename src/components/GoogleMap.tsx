/**
 * Google's map of a place, shown only when the reader asks for it, as asked.
 *
 * An embedded Google map sends the reader's IP address to Google and may set Google's cookies, so it is not loaded by
 * itself: the Map tab says so in a line, and the map comes when "Show the map" is pressed. "Always show Google's maps"
 * remembers the choice in this browser (googleMapsAlways), and Settings turns it off again. "Open in Google Maps" goes
 * to the same place on Google's own site instead.
 *
 * It fills the box it is put in, as the iframe it replaces did.
 */
import { useEffect, useState } from "react";
import { MapTrifold } from "@phosphor-icons/react";

const KEY = "cs-google-maps";
const EVENT = "cs:google-maps";

/** Whether Google's maps are shown without asking, in this browser; and its setter, which every map hears. */
export function useGoogleMapsAlways(): [boolean, (on: boolean) => void] {
  const read = () => {
    try {
      return localStorage.getItem(KEY) === "always";
    } catch {
      return false;
    }
  };
  const [on, setOn] = useState(read);
  useEffect(() => {
    const again = () => setOn(read());
    window.addEventListener(EVENT, again);
    window.addEventListener("storage", again);
    return () => {
      window.removeEventListener(EVENT, again);
      window.removeEventListener("storage", again);
    };
  }, []);
  const set = (v: boolean) => {
    try {
      if (v) localStorage.setItem(KEY, "always");
      else localStorage.removeItem(KEY);
    } catch {
      /* not kept: the choice holds for this page only */
    }
    setOn(v);
    window.dispatchEvent(new Event(EVENT));
  };
  return [on, set];
}

export function GoogleMap({ src, title, allowFullScreen = false }: { src: string; title: string; allowFullScreen?: boolean }) {
  const [always, setAlways] = useGoogleMapsAlways();
  const [shown, setShown] = useState(false);
  if (shown || always) {
    return (
      <iframe
        title={title}
        src={src}
        width="100%"
        height="100%"
        style={{ border: 0, display: "block" }}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen={allowFullScreen}
      />
    );
  }
  // The same place on Google's own site: the embed's address without the part that makes it an embed.
  const open = src.replace(/&output=embed/, "");
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-5 text-center modal-tile" role="region" aria-label={title}>
      <MapTrifold size={28} weight="fill" className="text-muted-foreground" aria-hidden />
      <p className="text-xs font-sans text-muted-foreground leading-relaxed max-w-sm">
        This map is Google&rsquo;s. Showing it sends your IP address to Google, which may set its own cookies.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setShown(true)}
          className="px-3.5 py-1.5 rounded-full text-xs font-semibold font-sans chip-selected border transition-colors cursor-pointer"
        >
          Show the map
        </button>
        <button
          type="button"
          onClick={() => setAlways(true)}
          className="px-3.5 py-1.5 rounded-full text-xs font-medium font-sans border border-border text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
        >
          Always show Google&rsquo;s maps
        </button>
      </div>
      <a href={open} target="_blank" rel="noopener noreferrer" className="text-[11px] font-sans text-muted-foreground hover:text-foreground underline underline-offset-2">
        Open in Google Maps
      </a>
    </div>
  );
}
