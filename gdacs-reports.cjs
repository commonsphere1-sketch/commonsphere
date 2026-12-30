/**
 * The address of a GDACS alert's own report, for the history lists' events
 * (build-event-history.cjs), whose alerts come without one: read from the
 * alerts saved for the Climate page (static/climate/disasters, one file a
 * country), which keep it.
 *
 * An alert is matched where its country, the day it began, its hazard and its
 * colour all agree; failing that - the country has no file, or the event is
 * filed under a neighbour - by the same day, hazard and colour and the name
 * GDACS gave the storm, in any country. Where more than one event fits, none
 * is given: three earthquakes of one day in one country cannot be told apart
 * by what the lists hold, and a wrong report is worse than none.
 */
const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "static/climate/disasters");
const REPORT = /^https:\/\/www\.gdacs\.org\/report\.aspx\?eventid=(\d+)/;
const same = (a, b) => a.toLowerCase().replace(/[^a-z]/g, "") === b.toLowerCase().replace(/[^a-z]/g, "");
const all = new Map(
  fs
    .readdirSync(DIR)
    .filter((f) => /^[A-Z]{2}\.json$/.test(f))
    .map((f) => [f.slice(0, 2), JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")).events.filter((e) => REPORT.test(e.url ?? ""))]),
);
/** The report of the one event these are of, its latest episode; null where they are of several, or there are none. */
const only = (list) => {
  const ids = new Set(list.map((e) => REPORT.exec(e.url)[1]));
  if (ids.size !== 1) return null;
  const episode = (u) => Number(/episodeid=(\d+)/.exec(u)?.[1] ?? 0);
  return list.map((e) => e.url).sort((a, b) => episode(b) - episode(a))[0];
};

/** `date` as YYYY-MM-DD, `hazard` as GDACS's kind ("Tropical cyclone"), `name` as GDACS's ("PODUL-25"), `alert` "Orange" or "Red". */
function gdacsReport(cc, date, hazard, name, alert) {
  const fits = (e) => e.date === date && same(e.kind, hazard) && same(e.alert, alert);
  const named = (list) => list.filter((e) => name && e.name.toLowerCase().includes(name.toLowerCase()));
  const here = (all.get(cc) ?? []).filter(fits);
  if (here.length) return only(here) ?? only(named(here));
  // A storm's name with its year is one storm's; a place's name ("China, Taiwan") is not.
  if (!/^[A-Z][A-Z -]*-\d{2}$/.test(name ?? "")) return null;
  return only(named([...all.values()].flat().filter(fits)));
}

module.exports = { gdacsReport };
