// A colour per job in a container's load plan, so a block can be found in the jobs table by the square
// beside its code. The eight are the dataviz reference palette's categorical colours, in its order (the
// order is what keeps neighbours apart for colour-blind eyes); a ninth job and later are chart grey. They
// say which job, never good, warn or bad, and nothing else in the app uses them.

const SERIES = ["bg-series-1", "bg-series-2", "bg-series-3", "bg-series-4", "bg-series-5", "bg-series-6", "bg-series-7", "bg-series-8"];

/** The fill for the job at `index` (0-based) in its container's table order. */
export const seriesClass = (index: number) => SERIES[index] ?? "bg-chart-2";

/** The ink for a label inside that fill: near-black on the yellow, white on the rest. */
export const seriesInk = (index: number) => (index === 3 ? "text-[#0b0b0b]" : "text-white");
