// The dashboard's two chart forms, in plain HTML: columns for months, bars for parts of a whole. One
// series each, in the theme's chart grey (colour stays for what it says: tone). Each column carries its
// short value on top so it reads without a pointer; hovering shows the full value. Screen readers get a
// table of the same numbers.

import type { ChartPoint } from "../lib/crm/dashboard-charts.ts";

const LABEL_ROOM = "1.25rem";

export function ColumnChart({ points, caption }: { points: ChartPoint[]; caption: string }) {
  const max = Math.max(0, ...points.map((p) => p.value));
  const columns = { gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` };
  return (
    <figure className="flex flex-col gap-2">
      <div className="grid h-44 gap-[2px] border-b" style={columns} aria-hidden>
        {points.map((p) => (
          <div key={p.label} className="group relative flex h-full flex-col items-center justify-end gap-1">
            <span className="text-[0.75rem] leading-none text-muted-foreground tabular-nums">{p.short ?? p.display}</span>
            <div
              className="w-full max-w-10 rounded-t-[4px] bg-chart-3 transition-colors group-hover:bg-chart-5"
              style={{ height: max ? `calc((100% - ${LABEL_ROOM}) * ${p.value / max})` : 0 }}
            />
            <div className="pointer-events-none absolute top-0 left-1/2 z-10 -translate-x-1/2 rounded-md border bg-popover px-2 py-1 text-[0.75rem] whitespace-nowrap text-popover-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
              <div className="text-muted-foreground">{p.label}</div>
              <div className="font-medium tabular-nums">{p.display}</div>
              {p.detail && <div className="text-muted-foreground">{p.detail}</div>}
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-[2px] text-center text-[0.75rem] text-muted-foreground" style={columns} aria-hidden>
        {points.map((p) => (
          <span key={p.label} className="truncate">
            {p.label}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td>
                {p.display}
                {p.detail ? `, ${p.detail}` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function BarList({ points }: { points: ChartPoint[] }) {
  const max = Math.max(0, ...points.map((p) => p.value));
  return (
    <ul className="flex flex-col gap-3">
      {points.map((p) => (
        <li key={p.label} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-[0.875rem]">
            <span className="min-w-0">{p.label}</span>
            <span className="font-medium tabular-nums">{p.display}</span>
          </div>
          <div className="h-2 w-full rounded-r-[4px] bg-muted" aria-hidden>
            <div className="h-full rounded-r-[4px] bg-chart-3" style={{ width: max ? `${(p.value / max) * 100}%` : 0 }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
