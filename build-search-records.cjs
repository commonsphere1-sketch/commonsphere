#!/usr/bin/env node
/**
 * build-search-records.cjs
 *
 * What the header's search finds events, former leaders and ministers by, as asked ("update this with the site data").
 * Nothing is fetched and nothing is added: each name is one the site already holds, gathered from the files its pages
 * read, so that the search has one file to ask for where the pages have hundreds.
 *
 *   static/search/events.json   every event on the History page's lines (static/history), once: its title, when it was, and
 *                               its sort. One found on several lines is kept under the place it is most its own - the one
 *                               country or US state that has it; failing that the world's line, a continent's, or the first
 *                               country's that does.
 *   static/search/people.json   who held each country's two highest offices before now, and when (static/predecessors), and
 *                               who sits in each government now (static/cabinets).
 *
 * The policies' titles are in a file of their own already (static/policies/names.json, build-policies.cjs), and the towns
 * in theirs (static/search/towns.json, build-search-towns.cjs).
 *
 *   node build-search-records.cjs      after build-history-pins, build-history-ideas, build-predecessors or build-cabinets
 */
const fs = require("fs");
const path = require("path");

const dir = (d) => path.join(__dirname, "static", d);
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const files = (d) => fs.readdirSync(dir(d)).filter((f) => f.endsWith(".json"));
const REGIONS = ["world", "africa", "asia", "europe", "north-america", "south-america", "oceania"];
const isPlace = (key) => /^[A-Z]{2}(-[A-Z]{2})?$/.test(key);

/* ── The events ── */
const lines = new Map();
for (const f of files("history")) {
  const key = f.slice(0, -5);
  if (!isPlace(key) && !REGIONS.includes(key)) continue;
  lines.set(key, read(path.join(dir("history"), f)));
}
/** An event, wherever it is told: its title and when it was are the same on every line it stands on. */
const seen = new Map();
for (const [key, pins] of lines)
  for (const p of pins) {
    const id = `${p.t}\u0000${p.w}`;
    if (!seen.has(id)) seen.set(id, { p, on: [] });
    seen.get(id).on.push(key);
  }
const home = (on) => {
  const own = on.filter(isPlace);
  // The United States' line and one of its states': the state is the nearer.
  const near = own.length === 2 && own.includes("US") ? own.filter((k) => k.startsWith("US-")) : own;
  if (near.length === 1) return near[0];
  return REGIONS.find((r) => on.includes(r)) ?? own.sort()[0];
};
const events = {};
for (const { p, on } of seen.values()) (events[home(on)] ??= []).push([p.t, p.w, p.k]);

/* ── The people ── */
const before = {};
for (const f of files("predecessors")) {
  const j = read(path.join(dir("predecessors"), f));
  const rows = [];
  for (const o of j.offices) for (const h of o.holders) rows.push([h.name, o.office, h.from.slice(0, 4), h.to.slice(0, 4), o.roles[0] === "state" ? 1 : 0]);
  if (rows.length) before[j.cc] = rows;
}
const now = {};
for (const f of files("cabinets")) {
  const j = read(path.join(dir("cabinets"), f));
  const rows = j.people.filter((p) => p.n && p.p?.length).map((p) => [p.n, p.p.map((x) => x[0]).join(", ")]);
  if (rows.length) now[j.code] = rows;
}

const count = (o) => Object.values(o).reduce((n, l) => n + l.length, 0);
const write = (name, o) => {
  const f = path.join(dir("search"), name);
  fs.writeFileSync(f, JSON.stringify(o));
  return Math.round(fs.statSync(f).size / 1024);
};
const a = write("events.json", events);
const b = write("people.json", { before, now });
const told = [...lines.values()].reduce((n, l) => n + l.length, 0);
if (count(events) !== seen.size) throw new Error("An event was lost");
console.log(`events: ${count(events)} from ${told} on ${lines.size} lines, ${a} KB`);
console.log(`people: ${count(before)} terms before now in ${Object.keys(before).length} countries, ${count(now)} in office in ${Object.keys(now).length}, ${b} KB`);
