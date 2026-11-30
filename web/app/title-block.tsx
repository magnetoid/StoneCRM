import type { Spec } from "../../spec/layout.ts";
import { mm } from "./sizes";

export const TYPE_NAMES: Record<Spec["type"], string> = {
  headstone_on_base: "Headstone on base",
  full_monument: "Full monument",
};

/** The drawing sheet's title block, in the corner of the 3D view. */
export function TitleBlock({ spec, checkedAgainst }: { spec: Spec; checkedAgainst?: string }) {
  const { w, d, h } = spec.envelope;
  return (
    <dl className="title-block">
      <div className="tb-job">
        <dt>Job</dt>
        <dd>{spec.job.name}</dd>
      </div>
      <div>
        <dt>Type</dt>
        <dd>{TYPE_NAMES[spec.type] ?? spec.type}</dd>
      </div>
      <div>
        <dt>Overall</dt>
        <dd className="tabular-nums">{mm(w)} × {mm(d)} × {mm(h)}</dd>
      </div>
      <div className="tb-wide">
        <dt>Materials</dt>
        <dd>{spec.job.materials.join(", ") || "Not set"}</dd>
      </div>
      <div className="tb-wide">
        <dt>Section</dt>
        <dd>{checkedAgainst ?? "None"}</dd>
      </div>
      <div>
        <dt>Schema</dt>
        <dd className="tabular-nums">{spec.schema_version}</dd>
      </div>
    </dl>
  );
}
