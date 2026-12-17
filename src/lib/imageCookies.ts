/**
 * Wikimedia's pictures without Wikimedia's cookies, as asked.
 *
 * A browser that loads a picture from another site sends that site's cookies with the request and keeps any it sets
 * (Wikimedia sets an identifier, WMF-Uniq, for up to a year). Loaded "anonymously" - the crossorigin attribute - it
 * sends none and keeps none. upload.wikimedia.org allows that (it answers every request with
 * Access-Control-Allow-Origin: *), so every picture from it - leaders' portraits, places' photographs, flags of
 * divisions, history pictures - is loaded that way.
 *
 * It is done here, once, rather than on each of the site's many <img>: the attribute has to be set before the picture's
 * address, or the browser has already asked without it. React sets an image's address with setAttribute, and code
 * that preloads one sets .src; both are taught to add the attribute first for this host. Nothing else is changed:
 * other hosts load as they did (flagcdn.com, for one, does not allow anonymous loading).
 *
 * Imported first in src/index.tsx, before anything draws an image.
 */
const ANONYMOUS_HOSTS = new Set(["upload.wikimedia.org"]);

function wantsAnonymous(value: unknown): boolean {
  if (typeof value !== "string" || !value) return false;
  try {
    const url = new URL(value.trim().split(/\s+/)[0], window.location.href);
    return url.protocol === "https:" && ANONYMOUS_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

if (typeof window !== "undefined" && typeof HTMLImageElement !== "undefined") {
  const setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
    if (this instanceof HTMLImageElement && (name === "src" || name === "srcset") && wantsAnonymous(value) && !this.hasAttribute("crossorigin")) {
      setAttribute.call(this, "crossorigin", "anonymous");
    }
    return setAttribute.call(this, name, value);
  };

  const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
  if (src?.set && src.get) {
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      configurable: true,
      enumerable: src.enumerable,
      get: src.get,
      set(this: HTMLImageElement, value: string) {
        if (wantsAnonymous(value) && !this.hasAttribute("crossorigin")) this.crossOrigin = "anonymous";
        src.set!.call(this, value);
      },
    });
  }
}

export {};
