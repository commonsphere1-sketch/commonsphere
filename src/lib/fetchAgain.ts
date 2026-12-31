/**
 * A file of the site's own, asked for twice more where the line drops or the server falters, a little later each time. What is
 * not there (404) is not asked for again. Whoever keeps what came of it keeps only an answer: `dropped` says that there was
 * none, so that the next to ask is not told a file is missing because the line was down once.
 */
const WAITS = [400, 1500];
export async function fetchAgain(url: string): Promise<Response> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url);
      if (r.status < 500 || i >= WAITS.length) return r;
    } catch (e) {
      if (i >= WAITS.length) throw e;
    }
    await new Promise((done) => setTimeout(done, WAITS[i]));
  }
}

/** Whether a load failed for want of an answer - no line, or the server's own fault - and not because the file is not there. */
export const dropped = (e: unknown) => e instanceof TypeError || (e instanceof Error && /^5\d\d$/.test(e.message));
