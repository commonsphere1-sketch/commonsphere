import { useEffect, useState } from "react";

/** A file of the site's own (static/), read when it is asked for: null while it is read, or where there is none. */
export function useFile<T>(url: string | null): T | null {
  const [held, setHeld] = useState<{ url: string; got: T } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url)
      .then((r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "") ? (r.json() as Promise<T>) : null))
      .then((got) => live && got && setHeld({ url, got }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [url]);
  return held && held.url === url ? held.got : null;
}
