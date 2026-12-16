/**
 * A colour made fit to be read as text in the current theme.
 *
 * Status and series colours (green for a rise, amber for a warning, a chart's hue) were picked to look right as fills;
 * written as small text they fell short of WCAG 1.4.3's 4.5:1, most of all in the light theme (green 2.5:1, amber
 * 2.1:1 on white). `legible` keeps the hue and moves it toward the page's ink, darker in the light theme and lighter in
 * the dark one, by the least amount that gives 4.5:1 on every surface text sits on in that theme: the page, the cards,
 * the muted fills, and each of these tinted 15% with the colour itself, as a chip or a chosen tab is. A colour that
 * already passes is returned as it is. Colours it cannot read (a CSS variable, a
 * named colour) are returned unchanged; the theme's variables are already set to pass.
 */

type RGB = [number, number, number];

/** The theme's ink, from index.css: --color-foreground. */
const INK: Record<"light" | "dark", RGB> = {
  light: hsl(38, 18, 8),
  dark: hsl(40, 16, 92),
};

/** Where text sits in each theme: the page, the card and the muted fill (index.css), with the lighter of the dark
 * theme's raised surfaces. */
const SURFACES: Record<"light" | "dark", RGB[]> = {
  light: [[255, 255, 255], [247, 247, 247], hsl(42, 16, 92)],
  dark: [[6, 6, 6], [16, 16, 16], [28, 28, 28]],
};

const NEED = 4.5;

function hsl(h: number, s: number, l: number): RGB {
  const S = s / 100;
  const L = l / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round((L - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)))) * 255);
  };
  return [f(0), f(8), f(4)];
}

function parse(c: string): RGB | null {
  const s = c.trim().toLowerCase();
  let m = s.match(/^#([0-9a-f]{6})$/);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = s.match(/^#([0-9a-f]{3})$/);
  if (m) return [0, 1, 2].map((i) => parseInt(m![1][i] + m![1][i], 16)) as RGB;
  m = s.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*(?:[,/]\s*(1|1\.0+|100%)\s*)?\)$/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null; // a variable, a named colour, or a colour with transparency
}

function luminance([r, g, b]: RGB): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v * t + b[i] * (1 - t))) as RGB;

const seen = new Map<string, string>();

/** `color`, moved toward the theme's ink just enough to read at 4.5:1 on the theme's surfaces. */
export function legible(color: string, isLight: boolean): string {
  const key = `${isLight ? "l" : "d"}${color}`;
  const hit = seen.get(key);
  if (hit) return hit;
  const rgb = parse(color);
  let out = color;
  if (rgb) {
    const theme = isLight ? "light" : "dark";
    // Each surface as it is, and as a chip or a chosen tab tints it with the colour itself (up to 15%).
    const under = SURFACES[theme].flatMap((s) => [s, mix(rgb, s, 0.15)]);
    const passes = (c: RGB) => under.every((s) => contrast(c, s) >= NEED);
    if (!passes(rgb)) {
      for (let share = 0.95; share >= 0; share -= 0.05) {
        const c = mix(rgb, INK[theme], share);
        if (passes(c)) {
          out = `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
          break;
        }
      }
    }
  }
  seen.set(key, out);
  return out;
}
