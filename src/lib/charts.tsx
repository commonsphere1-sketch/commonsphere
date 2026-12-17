/**
 * Recharts, with each chart's figures given to screen readers.
 *
 * A chart is a drawing: a screen reader finds in it at most the odd axis label, and none of the figures. So every chart
 * made from this module is hidden from screen readers, and beside it, unseen, is a table of the same figures it draws:
 * one row for each point along the chart (a year, a country, a slice), one column for each line, bar, area or slice.
 *
 * The figures are the chart's own data, nothing added: each is written as the chart's hover box writes it (its
 * formatter, where it has one), or else as it is held, with its unit. A missing one reads "Not held". A line, bar or
 * area the chart hides is left out of the table too. The table is named by the chart's aria-label, and its columns by
 * each series' name: give both, as the words a reader would see around the chart.
 *
 * Everything else is Recharts itself: import charts from here, not from "recharts".
 */
import { Children, Fragment, forwardRef, isValidElement, type ComponentProps, type ComponentType, type ReactElement, type ReactNode } from "react";
import * as R from "recharts";

export * from "recharts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Props = Record<string, any>;
type El = ReactElement<Props>;
type Row = Record<string, unknown>;
type Key = string | number | ((row: Row) => unknown) | undefined;

const NUMBER = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 15 });
const NOT_HELD = "Not held";

/** The chart's parts, through fragments and lists. */
function parts(children: ReactNode): El[] {
  const out: El[] = [];
  Children.forEach(children, (c) => {
    if (!isValidElement<Props>(c)) return;
    if (c.type === Fragment) out.push(...parts(c.props.children));
    else out.push(c);
  });
  return out;
}

function read(row: Row | undefined, key: Key): unknown {
  if (!row || key === undefined || key === null) return undefined;
  if (typeof key === "function") {
    try {
      return key(row);
    } catch {
      return undefined;
    }
  }
  return row[key];
}

/** A value as plain text, or null if it is not one a table can show. */
function plain(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return Number.isFinite(v) ? NUMBER.format(v) : null;
  if (typeof v === "string") return v.trim() === "" ? null : v;
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString().slice(0, 10);
  if (Array.isArray(v)) {
    const xs = v.map(plain);
    return xs.every((x) => x !== null) ? xs.join(" to ") : null;
  }
  return null;
}

/** What a formatter gave, if it is text (a formatter may return a drawing, which a table cannot hold). */
function text(v: unknown): string | null {
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === "string" || typeof v === "number") return String(v);
  return null;
}

type Series = { el: El; key: Key; name: string; unit: string; data?: Row[] };

function seriesName(p: Props, fallback: string): string {
  if (typeof p.name === "string" && p.name.trim()) return p.name;
  if (typeof p.dataKey === "string" || typeof p.dataKey === "number") return String(p.dataKey);
  return fallback;
}

/**
 * One table of a chart's figures. It is hidden inside a box of its own: a table is as wide as its figures whatever width
 * it is given, so hidden by itself it stretched the page past a phone's screen; the box, one pixel and clipped, holds it.
 */
function FigureTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((h, i) =>
              // A column with no heading of its own (the names down the side) leaves its corner empty: a td, as an empty th is not allowed.
              h ? (
                <th key={i} scope="col">
                  {h}
                </th>
              ) : (
                <td key={i} />
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) =>
                j === 0 && head.length > 1 ? (
                  <th key={j} scope="row">
                    {c}
                  </th>
                ) : (
                  <td key={j}>{c}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SERIES = new Set<unknown>([R.Line, R.Area, R.Bar, R.Radar]);

/** The figures of a line, area, bar, composed or radar chart: a row for each point along it, a column for each series. */
function categorical(props: Props): ReactNode {
  const kids = parts(props.children);
  const vertical = props.layout === "vertical";
  const series: Series[] = kids
    .filter((k) => SERIES.has(k.type) && !k.props.hide && k.props.dataKey !== undefined)
    .map((k, i) => ({ el: k, key: k.props.dataKey, name: seriesName(k.props, `Series ${i + 1}`), unit: typeof k.props.unit === "string" ? k.props.unit : "", data: Array.isArray(k.props.data) && k.props.data.length ? k.props.data : undefined }));
  // (A Bar is given an empty list of its own by Recharts: only a series that brings rows has data of its own.)
  if (!series.length) return null;

  // The axis the points are laid along, and how it labels them.
  const along = kids.find((k) => (k.type === R.PolarAngleAxis ? true : vertical ? k.type === R.YAxis && k.props.dataKey !== undefined : k.type === R.XAxis));
  const tooltip = kids.find((k) => k.type === R.Tooltip);
  const chartData: Row[] = Array.isArray(props.data) ? props.data : [];
  const fmt = tooltip?.props.formatter;

  // A series the code names only by its key ("v") takes the name its hover box gives it, where the box gives one.
  series.forEach((s) => {
    if (typeof s.el.props.name === "string" || typeof fmt !== "function") return;
    const row = (s.data ?? chartData).find((r) => read(r, s.key) !== null && read(r, s.key) !== undefined);
    if (!row) return;
    try {
      const v = read(row, s.key);
      const out = fmt(v, s.name, { dataKey: s.key, name: s.name, value: v, payload: row, unit: s.unit }, 0, []);
      if (Array.isArray(out) && typeof out[1] === "string" && out[1].trim()) s.name = out[1];
    } catch {
      /* no name from the box */
    }
  });

  // The points, in order: the chart's own rows, or, where each series brings its own, every point any of them has.
  const seriesKeys = new Set(series.map((s) => (typeof s.key === "function" ? null : String(s.key))));
  let catKey: Key = along?.props.dataKey;
  const sample = chartData[0] ?? series.find((s) => s.data?.length)?.data?.[0];
  if (catKey === undefined && sample) {
    catKey = ["name", "label", "year", "date", "period", "x"].find((k) => k in sample && !seriesKeys.has(k));
  }
  // Each point is named as the axis names it, unless the axis shortens names so far that two read the same (a month
  // written as its year): then as it is held. A year is written as a year, not as a number with a comma.
  const held = (row: Row | undefined, i: number): string => {
    const raw = read(row, catKey);
    if (typeof raw === "number" && Number.isInteger(raw)) return String(raw);
    return plain(raw) ?? String(i + 1);
  };
  // The hover box's own label for a point, where it has one; else the axis's.
  const boxLabel = tooltip?.props.labelFormatter;
  const tick = along?.props.tickFormatter;
  const shown = (row: Row | undefined, i: number): string | null => {
    const raw = read(row, catKey);
    if (raw === undefined || raw === null) return null;
    if (typeof boxLabel === "function") {
      try {
        const t = text(boxLabel(raw, [{ payload: row }]));
        if (t) return t;
      } catch {
        /* on to the axis */
      }
    }
    if (typeof tick !== "function") return null;
    try {
      return text(tick(raw, i));
    } catch {
      return null;
    }
  };
  const every = chartData.length && series.every((s) => !s.data) ? chartData : series.flatMap((s) => s.data ?? chartData);
  const heldAll = every.map(held);
  const shownAll = every.map(shown);
  const byAxis = shownAll.every((x) => x !== null) && new Set(shownAll).size === new Set(heldAll).size;
  const label = (row: Row | undefined, i: number): string => (byAxis ? (shown(row, i) ?? held(row, i)) : held(row, i));

  type Point = { label: string; rows: (Row | undefined)[] };
  const points: Point[] = [];
  if (chartData.length && series.every((s) => !s.data)) {
    chartData.forEach((row, i) => points.push({ label: label(row, i), rows: series.map(() => row) }));
  } else {
    const at = new Map<string, Point>();
    series.forEach((s, si) =>
      (s.data ?? chartData).forEach((row, i) => {
        const l = label(row, i);
        let p = at.get(l);
        if (!p) {
          p = { label: l, rows: series.map(() => undefined) };
          at.set(l, p);
          points.push(p);
        }
        p.rows[si] = row;
      }),
    );
  }
  if (!points.length) return null;

  const cell = (s: Series, row: Row | undefined, i: number): string => {
    const v = read(row, s.key);
    if (v === null || v === undefined) return NOT_HELD;
    if (typeof fmt === "function") {
      try {
        const item = { dataKey: s.key, name: s.name, value: v, payload: row, unit: s.unit, color: s.el.props.stroke ?? s.el.props.fill };
        const t = text(fmt(v, s.name, item, i, [item]));
        if (t) return t;
      } catch {
        /* the formatter wants something else: the value as held */
      }
    }
    if (typeof props.figures === "function") {
      const write = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? text(props.figures(x)) : null);
      const t = Array.isArray(v) ? (v.every((x) => write(x)) ? v.map(write).join(" to ") : null) : write(v);
      if (t) return t;
    }
    const p = plain(v);
    return p === null ? NOT_HELD : p + s.unit;
  };

  // A figure drawn as two lines - solid to the last estimate, dashed beyond it - is one column, not two: each year has
  // one figure, marked where it is a projection. (The dashed line starts at the last estimate, so the two meet in
  // that year; it is the estimate's.) The projection is the series named as the other's, ", projected".
  const columns: { name: string; of: number[] }[] = [];
  const merged = new Set<number>();
  series.forEach((s, si) => {
    if (merged.has(si)) return;
    const pj = series.findIndex((o, oi) => oi !== si && !merged.has(oi) && o.name === `${s.name}, projected`);
    if (pj >= 0) merged.add(pj);
    columns.push({ name: s.name, of: pj >= 0 ? [si, pj] : [si] });
  });
  const figure = (col: { of: number[] }, p: Point, i: number): string => {
    const [own, ahead] = col.of;
    const mine = cell(series[own], p.rows[own], i);
    if (ahead === undefined || mine !== NOT_HELD) return mine;
    const later = cell(series[ahead], p.rows[ahead], i);
    return later === NOT_HELD ? NOT_HELD : `${later} (projected)`;
  };

  const head = [typeof along?.props.name === "string" && along.props.name.trim() ? along.props.name : typeof catKey === "string" ? (catKey === "label" || catKey === "name" ? "" : catKey.charAt(0).toUpperCase() + catKey.slice(1)) : "Point", ...columns.map((c) => c.name)];
  const rows = points.map((p, i) => [p.label, ...columns.map((c) => figure(c, p, i))]);
  return <FigureTable caption={caption(props, columns.map((c) => c.name))} head={head} rows={rows} />;
}

/** What the table is of: the chart's own label (aria-label), else the names of what it draws. */
function caption(props: Props, names: string[]): string {
  const own = props["aria-label"];
  return typeof own === "string" && own.trim() ? own : `The chart's figures: ${names.join(", ")}`;
}

/** The figures of a pie or donut: a row for each slice. */
function pie(props: Props): ReactNode {
  const kids = parts(props.children);
  const tooltip = kids.find((k) => k.type === R.Tooltip);
  const fmt = tooltip?.props.formatter;
  const tables = kids
    // A ring drawn behind the slices, with no hover box of its own, is not a figure.
    .filter((k) => k.type === R.Pie && k.props.tooltipType !== "none" && Array.isArray(k.props.data) && k.props.data.length)
    .map((k, pi) => {
      const p = k.props;
      const nameKey: Key = p.nameKey ?? "name";
      const valueKey: Key = p.dataKey ?? "value";
      const title = seriesName(p, "Value");
      const rows = (p.data as Row[]).map((row, i) => {
        const v = read(row, valueKey);
        const name = plain(read(row, nameKey)) ?? String(i + 1);
        let shown: string | null = null;
        if (v !== null && v !== undefined && typeof fmt === "function") {
          try {
            const item = { dataKey: valueKey, name, value: v, payload: row };
            shown = text(fmt(v, name, item, i, [item]));
          } catch {
            shown = null;
          }
        }
        if (shown === null && typeof props.figures === "function" && typeof v === "number" && Number.isFinite(v)) shown = text(props.figures(v));
        return [name, shown ?? plain(v) ?? NOT_HELD];
      });
      const sliceHead = typeof nameKey !== "string" || nameKey === "name" || nameKey === "label" ? "" : nameKey.charAt(0).toUpperCase() + nameKey.slice(1);
      return <FigureTable key={pi} caption={caption(props, [title])} head={[sliceHead, title]} rows={rows} />;
    });
  return tables.length ? <>{tables}</> : null;
}

/** The figures of a scatter chart: a row for each point, with what each axis measures. */
function scatter(props: Props): ReactNode {
  const kids = parts(props.children);
  const axes = [R.XAxis, R.YAxis, R.ZAxis].map((t) => kids.find((k) => k.type === t)).filter((a): a is El => !!a && a.props.dataKey !== undefined);
  const tables = kids
    .filter((k) => k.type === R.Scatter && !k.props.hide && Array.isArray(k.props.data) && k.props.data.length)
    .map((k, si) => {
      const data = k.props.data as Row[];
      const nameKey = ["name", "label", "country", "place"].find((n) => n in data[0]);
      const head = [...(nameKey ? [nameKey] : []), ...axes.map((a) => (typeof a.props.name === "string" ? a.props.name : String(a.props.dataKey)))];
      const rows = data.map((row) => [...(nameKey ? [plain(row[nameKey]) ?? NOT_HELD] : []), ...axes.map((a) => {
        const p = plain(read(row, a.props.dataKey));
        return p === null ? NOT_HELD : p + (typeof a.props.unit === "string" ? a.props.unit : "");
      })]);
      return <FigureTable key={si} caption={caption(props, [seriesName(k.props, "Points")])} head={head} rows={rows} />;
    });
  return tables.length ? <>{tables}</> : null;
}

/** What a chart takes besides Recharts' own props. */
type ForReaders = {
  /** How the table writes a figure, for a chart with no hover box to say: the same as the figures printed beside it. */
  figures?: (v: number) => string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function readable<C extends ComponentType<any>>(Chart: C, figures: (p: Props) => ReactNode, name: string) {
  const Wrapped = forwardRef<unknown, Props>((props, ref) => {
    let table: ReactNode = null;
    try {
      table = figures(props);
    } catch (e) {
      // Seen while the site is worked on, never by a reader: a chart whose figures could not be read.
      if (import.meta.env.DEV) console.warn(`${name}: no table of figures could be made`, e);
      table = null;
    }
    if (table === null && import.meta.env.DEV) console.warn(`${name}: no table of figures (no series with a dataKey, or no data)`, props["aria-label"] ?? "");
    // With no table to stand in for it, the drawing is left as it was.
    const Inner = Chart as ComponentType<Props>;
    const { figures: _figures, ...own } = props;
    return (
      <>
        <Inner ref={ref} {...own} {...(table ? { "aria-hidden": true } : {})} />
        {table}
      </>
    );
  });
  Wrapped.displayName = name;
  return Wrapped as unknown as ComponentType<ComponentProps<C> & ForReaders>;
}

export const LineChart = readable(R.LineChart, categorical, "LineChart");
export const AreaChart = readable(R.AreaChart, categorical, "AreaChart");
export const BarChart = readable(R.BarChart, categorical, "BarChart");
export const ComposedChart = readable(R.ComposedChart, categorical, "ComposedChart");
export const RadarChart = readable(R.RadarChart, categorical, "RadarChart");
export const PieChart = readable(R.PieChart, pie, "PieChart");
export const ScatterChart = readable(R.ScatterChart, scatter, "ScatterChart");
