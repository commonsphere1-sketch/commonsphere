/**
 * A Wikimedia Commons file as a picture the site can load without Wikimedia's cookies, as asked.
 *
 * Commons' own links to a file (Special:FilePath) redirect, and a redirect from commons.wikimedia.org does not allow
 * the "anonymous" loading that keeps a browser from sending or keeping cookies. The file's thumbnail on
 * upload.wikimedia.org does: its address is fixed by the MD5 of the file's name - /thumb/a/ab/Name.svg/120px-Name.svg.png
 * for a drawing, /thumb/a/ab/Name.png/120px-Name.png for a picture - so it is worked out here, and every image from
 * that host is loaded anonymously (src/lib/imageCookies.ts). Checked against the redirects for the site's division flags
 * on 15 December 2026: the same file at the sizes the site asks for.
 */

/** MD5 of a string's UTF-8 bytes, as hex: the browser has no MD5 of its own. RFC 1321. */
export function md5(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const words = new Uint32Array((((bytes.length + 8) >> 6) + 1) * 16);
  for (let i = 0; i < bytes.length; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8);
  const bits = bytes.length * 8;
  words[words.length - 2] = bits >>> 0;
  words[words.length - 1] = Math.floor(bits / 0x100000000);
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  for (let off = 0; off < words.length; off += 16) {
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const s = S[(i >> 4) * 4 + (i % 4)];
      const sum = (a + f + K[i] + words[off + g]) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((sum << s) | (sum >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }
  return [a0, b0, c0, d0]
    .map((v) => Array.from({ length: 4 }, (_, i) => ((v >>> (i * 8)) & 0xff).toString(16).padStart(2, "0")).join(""))
    .join("");
}

/** A Commons file's thumbnail, the given width, on upload.wikimedia.org. A drawing (SVG) comes as a PNG of it. */
export function commonsThumb(file: string, width: number): string {
  const name = file.replace(/ /g, "_");
  const h = md5(name);
  const enc = encodeURIComponent(name);
  const thumb = /\.svg$/i.test(name) ? `${width}px-${enc}.png` : `${width}px-${enc}`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/${thumb}`;
}
