/**
 * Whether the site's live data jobs are working: reads data_refresh_runs, the
 * log the refresh-data Edge Function keeps of every run, and says which job
 * has failed, has stopped running, is stuck, or ran and wrote nothing - as the
 * elections job did from 3 November 2026 for a month without anyone seeing.
 * Also names a feed that no run of the last day could read.
 *
 * Read only, with the publishable key in .env.production: the same public
 * table any reader's browser can read. Times are the server's (its Date
 * header), not this machine's clock.
 *
 * Prints a Markdown report. Run daily by .github/workflows/data-health.yml,
 * which opens an issue when there is a problem and closes it when there is
 * none; GITHUB_OUTPUT gets problems=<count>.
 *
 *   node check-data-jobs.cjs
 */
const fs = require("fs");
const path = require("path");

/** Each job, what it refreshes, and how often pg_cron starts it (hours). */
const JOBS = {
  wb: { what: "World Bank country figures", every: 12 },
  bls: { what: "BLS state unemployment", every: 12 },
  governors: { what: "US governors", every: 12 },
  elections: { what: "US state election dates", every: 12 },
  bea: { what: "BEA state release dates", every: 12 },
  news: { what: "headlines", every: 0.5 },
  events: { what: "What's Happening events", every: 1 },
};

const env = Object.fromEntries(
  fs
    .readFileSync(path.join(__dirname, ".env.production"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^VITE_SUPABASE_(URL|ANON_KEY)=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);

async function runs(job, since) {
  const url = `${env.VITE_SUPABASE_URL}/rest/v1/data_refresh_runs?select=status,rows_written,message,started_at,finished_at&job=eq.${job}&started_at=gte.${since}&order=started_at.desc&limit=200`;
  const res = await fetch(url, { headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}` }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`data_refresh_runs: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return { now: new Date(res.headers.get("date")), rows: await res.json() };
}

const hours = (ms) => (ms / 3_600_000).toFixed(1);
const when = (iso) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

(async () => {
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error(".env.production has no Supabase address or publishable key");
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const problems = [];
  const lines = [];
  let now;
  for (const [job, { what, every }] of Object.entries(JOBS)) {
    const r = await runs(job, since);
    now = r.now;
    const list = r.rows;
    const last = list[0];
    const done = list.find((x) => x.status !== "running");
    const good = list.find((x) => x.status === "ok");
    const say = (p) => problems.push(`**${job}** (${what}): ${p}`);
    // Late: nothing started in three of its intervals, and never less than three hours.
    const late = Math.max(3 * every, 3) * 3_600_000;
    if (!last) say(`no run in the last 48 hours.`);
    else if (now - new Date(last.started_at) > late) say(`last ran ${hours(now - new Date(last.started_at))} h ago (${when(last.started_at)}); it should run every ${every} h.`);
    if (last?.status === "running" && now - new Date(last.started_at) > 15 * 60_000) say(`a run started ${when(last.started_at)} has not finished.`);
    if (done?.status === "failed") say(`its last run failed (${when(done.started_at)}): ${String(done.message ?? "").slice(0, 300)}`);
    if (done?.status === "ok" && !done.rows_written) say(`its last run (${when(done.started_at)}) finished but wrote nothing.`);
    // A feed that no run of the last day could read.
    const day = list.filter((x) => x.status === "ok" && now - new Date(x.started_at) < 86_400_000);
    if (day.length >= 2) {
      const unread = day.map((x) => new Set(((/feeds not read: (.*)$/.exec(x.message ?? "") ?? [])[1] ?? "").split("; ").map((f) => f.split(":")[0].trim()).filter(Boolean)));
      const always = [...unread[0]].filter((f) => unread.every((s) => s.has(f)));
      if (always.length) say(`${always.join(", ")} could not be read in any of its ${day.length} runs of the last day.`);
    }
    const fails = list.filter((x) => x.status === "failed").length;
    lines.push(
      `| ${job} | ${what} | ${last ? when(last.started_at) : "none"} | ${last?.status ?? "-"} | ${done?.rows_written ?? "-"} | ${good ? when(good.started_at) : "none in 48 h"} | ${fails} of ${list.length} |`,
    );
  }

  const out = [
    problems.length ? `${problems.length} problem${problems.length === 1 ? "" : "s"} with the live data jobs, checked ${when(now.toISOString())}:` : `All live data jobs are working, checked ${when(now.toISOString())}.`,
    "",
    ...problems.map((p) => `- ${p}`),
    ...(problems.length ? [""] : []),
    "| Job | Refreshes | Last run | Status | Rows | Last good run | Failed, last 48 h |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...lines,
    "",
    "Read from `data_refresh_runs` with the publishable key by `check-data-jobs.cjs`.",
  ].join("\n");
  console.log(out);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `problems=${problems.length}\n`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
