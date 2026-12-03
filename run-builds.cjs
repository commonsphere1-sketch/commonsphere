/**
 * Runs every build-*.cjs - the scripts that read the site's figures from their
 * sources and write src/data/ and static/ - one after another, then
 * build-data-log.cjs, then the type-check and the site's own build, and writes
 * a report of what each did: whether it ran, how long it took, and which
 * files it changed. A script that fails changes nothing it had not already
 * written, and the run goes on to the next.
 *
 * Run each week by .github/workflows/weekly-data-refresh.yml, which opens the
 * changes as a pull request for review, with this report as its description:
 * nothing reaches the site until it is read and merged.
 *
 *   node run-builds.cjs [report.md]
 *   node run-builds.cjs [report.md] --only=build-news-sources.cjs,build-states.cjs   (a test run of a few)
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const args = process.argv.slice(2);
const REPORT = args.find((a) => !a.startsWith("--")) || path.join(require("os").tmpdir(), "build-report.md");
const ONLY = (args.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
/** A script that runs longer than this is stopped and reported. */
const LIMIT_MIN = 45;

const changed = () =>
  new Set(
    spawnSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: __dirname, encoding: "utf8", maxBuffer: 64 << 20 })
      .stdout.split("\n")
      .filter(Boolean)
      .map((l) => l.slice(3)),
  );

function run(label, cmd, args, minutes = LIMIT_MIN) {
  const before = changed();
  const t0 = Date.now();
  // npm is a .cmd on Windows and needs the shell there; node is run by its own path, which may hold a space ("C:\Program Files").
  const shell = process.platform === "win32" && cmd === "npm";
  const r = spawnSync(cmd, args, { cwd: __dirname, encoding: "utf8", timeout: minutes * 60_000, maxBuffer: 256 << 20, shell });
  const secs = Math.round((Date.now() - t0) / 1000);
  const after = changed();
  const files = [...after].filter((f) => !before.has(f));
  const ok = r.status === 0;
  const why = ok ? "" : r.error?.code === "ETIMEDOUT" ? `stopped after ${minutes} min` : `exit ${r.status ?? r.signal}: ${`${r.stderr || ""}${r.stdout || ""}`.trim().split("\n").slice(-3).join(" / ").slice(0, 300)}`;
  console.log(`${ok ? "ok  " : "FAIL"} ${label} (${secs} s)${files.length ? ` · ${files.length} files changed` : ""}${why ? ` · ${why}` : ""}`);
  return { label, ok, secs, files, why };
}

const scripts = fs
  .readdirSync(__dirname)
  .filter((f) => /^build-.+\.cjs$/.test(f) && f !== "build-data-log.cjs" && (!ONLY.length || ONLY.includes(f)))
  .sort();
const results = scripts.map((f) => run(f, process.execPath, [f]));
results.push(run("build-data-log.cjs", process.execPath, ["build-data-log.cjs"]));
const typecheck = run("type-check", "npm", ["run", "typecheck"], 20);
const build = run("site build", "npm", ["run", "build"], 30);

const failed = results.filter((r) => !r.ok);
const moved = results.filter((r) => r.files.length);
const mins = Math.round(results.reduce((n, r) => n + r.secs, 0) / 60);
const report = [
  `The weekly data refresh: ${results.length} build scripts run in ${mins} min; ${moved.length} changed files, ${failed.length} failed.`,
  `Type-check: **${typecheck.ok ? "passes" : "fails"}**. Site build: **${build.ok ? "passes" : "fails"}**.`,
  "",
  "Nothing here is on the site until this pull request is reviewed and merged.",
  "",
  ...(failed.length ? ["### Failed - their files are as they were", "", ...failed.map((r) => `- \`${r.label}\`: ${r.why}`), ""] : []),
  ...(typecheck.ok ? [] : ["### Type-check", "", typecheck.why, ""]),
  ...(build.ok ? [] : ["### Site build", "", build.why, ""]),
  "### Changed",
  "",
  ...(moved.length ? moved.map((r) => `- \`${r.label}\` (${r.secs} s): ${r.files.slice(0, 8).map((f) => `\`${f}\``).join(", ")}${r.files.length > 8 ? ` and ${r.files.length - 8} more` : ""}`) : ["Nothing: every source gave what the site already had."]),
  "",
].join("\n");
fs.writeFileSync(REPORT, report);
console.log(`\nReport: ${REPORT}`);
