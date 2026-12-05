// The load plan: one bar the length of the weight limit, a block per job sized by its weight, the free
// space dashed. Greys, as the dashboard's charts are; colour stays for what it says. Screen readers get
// the same as a list.

import { WEIGHT_LIMIT_KG, kg, type JobLoad } from "../../../lib/crm/containers.ts";

export function LoadPlan({ lines, weightKg, full }: { lines: JobLoad[]; weightKg: number; full: number }) {
  const free = Math.max(0, WEIGHT_LIMIT_KG - weightKg);
  const share = (n: number) => `${(n / WEIGHT_LIMIT_KG) * 100}%`;
  return (
    <figure className="flex flex-col gap-2">
      <div className="flex h-24 w-full gap-[2px] rounded-lg border bg-muted/40 p-1" aria-hidden>
        {lines.map((line, i) => (
          <div
            key={line.jobId}
            title={`${line.code}: ${kg(line.shown.weightKg)}, ${line.shown.crates} crates`}
            className={`flex min-w-0 flex-col justify-end overflow-hidden rounded-[4px] px-2 py-1.5 text-[0.75rem] leading-tight text-white ${i % 2 ? "bg-chart-4" : "bg-chart-2"}`}
            style={{ width: share(line.shown.weightKg) }}
          >
            {/* A light job's block is too narrow for words; its title and the list below carry them. */}
            {line.shown.weightKg / WEIGHT_LIMIT_KG >= 0.1 && (
              <>
                <span className="truncate font-medium">{line.code.replace(/^TAN-/, "")}</span>
                <span className="truncate tabular-nums">{kg(line.shown.weightKg)}</span>
                <span className="truncate tabular-nums">{line.shown.crates} crates</span>
              </>
            )}
          </div>
        ))}
        {free > 0 && (
          <div
            className="grid min-w-0 flex-1 place-items-center rounded-[4px] border border-dashed border-foreground/20 text-[0.8125rem] text-muted-foreground tabular-nums"
            style={{ width: share(free) }}
          >
            <span className="truncate px-1">{kg(free)} free</span>
          </div>
        )}
      </div>
      <div className="flex justify-between text-[0.75rem] text-muted-foreground tabular-nums" aria-hidden>
        <span>0 kg</span>
        <span>{kg(WEIGHT_LIMIT_KG / 2)}</span>
        <span>{kg(WEIGHT_LIMIT_KG)} limit</span>
      </div>
      <figcaption className="text-[0.875rem]">
        <span className="font-medium tabular-nums">{kg(weightKg)}</span> of {kg(WEIGHT_LIMIT_KG)} ({full}%)
      </figcaption>
      <ul className="sr-only">
        {lines.map((line) => (
          <li key={line.jobId}>
            {line.code}: {kg(line.shown.weightKg)}, {line.shown.crates} crates
          </li>
        ))}
        <li>{kg(free)} free</li>
      </ul>
    </figure>
  );
}
