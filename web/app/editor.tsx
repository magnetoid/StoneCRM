"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type KeyboardEvent } from "react";
import type { Spec } from "../../spec/layout.ts";
import { cemeteryRules, findSection } from "../../spec/rules.ts";
import { validateSpec, type Issue } from "../../spec/validator.ts";
import { DIMS, looksLikeSpec, setNumber, setSection, type Dim } from "../lib/edit.ts";
import type { SpecFile } from "../lib/specs.ts";
import { queueBuild, type BuildResult } from "./actions";
import { Viewer } from "./viewer";

type Loaded = { key: string; label: string; original: Spec; count: number };

const DIM_NAMES: Record<Dim, string> = { w: "Width", d: "Depth", h: "Height" };
const TYPE_NAMES: Record<Spec["type"], string> = {
  headstone_on_base: "Headstone on base",
  full_monument: "Full monument",
};
const fieldId = (path: string) => `field${path.replace(/\//g, "-")}`;
const partIndex = (path?: string) => {
  const m = path && /^\/parts\/(\d+)(\/|$)/.exec(path);
  return m ? Number(m[1]) : undefined;
};
const words = (s: string) => s.replace(/_/g, " ");
const mm = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "?");

export function Editor({ specs, queueFolder }: { specs: SpecFile[]; queueFolder: string }) {
  const usable = useMemo(() => specs.filter((s) => looksLikeSpec(s.spec)), [specs]);
  const counter = useRef(0);
  const first = usable[0];
  const [loaded, setLoaded] = useState<Loaded | null>(() =>
    first ? { key: first.id, label: first.label, original: first.spec as Spec, count: 0 } : null,
  );
  const [spec, setSpec] = useState<Spec | null>(() => (first ? (first.spec as Spec) : null));
  const [edited, setEdited] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string>();
  const [build, setBuild] = useState<BuildResult | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [building, startBuild] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);

  const result = useMemo(() => (spec ? validateSpec(spec) : null), [spec]);
  const issues = result?.issues ?? [];
  const issuesByPath = useMemo(() => {
    const map = new Map<string, Issue[]>();
    for (const i of issues) map.set(i.path, [...(map.get(i.path) ?? []), i]);
    return map;
  }, [issues]);

  function load(key: string, label: string, original: Spec) {
    counter.current += 1;
    setLoaded({ key, label, original, count: counter.current });
    setSpec(original);
    setEdited(new Set());
    setSelected(undefined);
    setBuild(null);
    setFileError(undefined);
  }

  function chooseSpec(id: string) {
    const f = usable.find((s) => s.id === id);
    if (f) load(f.id, f.label, f.spec as Spec);
  }

  async function openFile(file: File) {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setFileError(`${file.name} is not JSON.`);
      return;
    }
    if (!looksLikeSpec(data)) {
      setFileError(`${file.name} is not a monument spec: it needs a job, an envelope and parts with sizes and places.`);
      return;
    }
    load(`file/${file.name}`, file.name, data);
  }

  function change(path: string, value: number) {
    setSpec((s) => (s ? setNumber(s, path, value) : s));
    setEdited((e) => new Set(e).add(path));
    setBuild(null);
  }

  function changeSection(value: string) {
    const [cemetery, section] = value ? value.split("/") : [null, null];
    setSpec((s) => (s ? setSection(s, cemetery, section) : s));
    setEdited((e) => new Set(e).add("/job/section"));
    setBuild(null);
  }

  function reset() {
    if (!loaded) return;
    setSpec(loaded.original);
    setEdited(new Set());
    setBuild(null);
  }

  function show(path?: string) {
    const i = partIndex(path);
    if (i !== undefined && spec?.parts[i]) setSelected(spec.parts[i].id);
    const target = path && (document.getElementById(fieldId(path)) as HTMLInputElement | null);
    if (target) {
      target.focus();
      target.select();
    } else if (i !== undefined) {
      document.getElementById(`row-${i}`)?.scrollIntoView({ block: "nearest" });
    }
  }

  function queue() {
    if (!spec) return;
    startBuild(async () => setBuild(await queueBuild(spec)));
  }

  const sectionValue = (() => {
    if (!spec?.job.cemetery || !spec.job.section) return "";
    const found = findSection(spec.job.cemetery, spec.job.section);
    return "error" in found ? `${spec.job.cemetery}/${spec.job.section}` : `${found.cemetery.id}/${found.section.id}`;
  })();
  const knownSection = cemeteryRules.cemeteries.some((c) => c.sections.some((s) => `${c.id}/${s.id}` === sectionValue));
  const groups = [...new Set(usable.map((s) => s.group))];

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand">Monument preview</h1>
        <div className="topbar-controls">
          <label className="control">
            <span className="control-label">Spec</span>
            <select value={loaded?.key.startsWith("file/") ? "" : (loaded?.key ?? "")} onChange={(e) => chooseSpec(e.target.value)}>
              {loaded?.key.startsWith("file/") && <option value="">{loaded.label}</option>}
              {groups.map((g) => (
                <optgroup key={g} label={g}>
                  {usable.filter((s) => s.group === g).map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <button type="button" className="button" onClick={() => fileInput.current?.click()}>
            Open file
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void openFile(f);
              e.target.value = "";
            }}
          />
          {edited.size > 0 && (
            <button type="button" className="button" onClick={reset}>
              Undo {edited.size === 1 ? "1 change" : `${edited.size} changes`}
            </button>
          )}
        </div>
        {fileError && <p className="file-error" role="alert">{fileError}</p>}
      </header>

      {!spec ? (
        <main className="empty">
          <p>No spec files found in spec/reference. Open a spec file to start.</p>
        </main>
      ) : (
        <main className="workspace">
          <section className="panel form-panel" aria-labelledby="sizes-title">
            <h2 id="sizes-title" className="panel-title">Sizes <span className="unit">mm</span></h2>
            <table className="sizes">
              <thead>
                <tr>
                  <th scope="col"><span className="visually-hidden">Part</span></th>
                  {DIMS.map((d) => <th key={d} scope="col">{DIM_NAMES[d]}</th>)}
                </tr>
              </thead>
              <tbody>
                <SizeRow
                  label="Envelope"
                  detail="overall"
                  base="/envelope"
                  values={spec.envelope}
                  issuesByPath={issuesByPath}
                  edited={edited}
                  onChange={change}
                  rowIssues={issuesByPath.has("/envelope")}
                />
                {spec.parts.map((p, i) => (
                  <SizeRow
                    key={`${loaded?.count}-${i}`}
                    id={`row-${i}`}
                    label={p.id}
                    detail={`${words(p.kind)} on ${words(p.place.on)}`}
                    base={`/parts/${i}/size`}
                    values={p.size}
                    issuesByPath={issuesByPath}
                    edited={edited}
                    onChange={change}
                    selected={p.id === selected}
                    onSelect={() => setSelected(p.id)}
                    rowIssues={issues.some((x) => partIndex(x.path) === i && !x.path.includes("/size/"))}
                  />
                ))}
              </tbody>
            </table>

            <label className="control control-block">
              <span className="control-label">Cemetery section</span>
              <select value={sectionValue} onChange={(e) => changeSection(e.target.value)}>
                <option value="">None: general rules only</option>
                {!knownSection && sectionValue && <option value={sectionValue}>Unknown: {sectionValue}</option>}
                {cemeteryRules.cemeteries.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {c.sections.map((s) => (
                      <option key={s.id} value={`${c.id}/${s.id}`}>{s.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
          </section>

          <section className="view" aria-label="Model">
            <div className="sheet">
              <Viewer
                spec={spec}
                frameKey={`${loaded?.key}#${loaded?.count}`}
                selected={selected}
                onSelect={(id) => {
                  setSelected(id);
                  const i = spec.parts.findIndex((p) => p.id === id);
                  if (i >= 0) document.getElementById(`row-${i}`)?.scrollIntoView({ block: "nearest" });
                }}
              />
              <p className="view-hint">Drag to turn, scroll to zoom, click a part to find it in the form.</p>
              <TitleBlock spec={spec} checkedAgainst={result?.checkedAgainst} />
            </div>
          </section>

          <section className="panel checks-panel" aria-labelledby="checks-title">
            <h2 id="checks-title" className="panel-title">
              Checks{" "}
              {issues.length > 0 && (
                <span className="count">{issues.length === 1 ? "1 problem" : `${issues.length} problems`}</span>
              )}
            </h2>
            <p className="checked-against">
              {result?.checkedAgainst
                ? `Checked against ${result.checkedAgainst} and the general rules.`
                : "Checked against the general rules. Choose a cemetery section to check its rules too."}
            </p>

            <div aria-live="polite">
              {issues.length === 0 ? (
                <p className="all-clear">No problems. The spec is ready to build.</p>
              ) : (
                <ul className="issues">
                  {issues.map((issue, k) => (
                    <li key={`${issue.code}-${issue.path}-${k}`}>
                      <p>{issue.message}</p>
                      {(partIndex(issue.path) !== undefined || issue.path.startsWith("/envelope")) && (
                        <button type="button" className="link" onClick={() => show(issue.path)}>
                          Show in form
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="build">
              <button
                type="button"
                className="button button-primary"
                disabled={issues.length > 0 || building}
                onClick={queue}
              >
                {building ? "Queueing build" : "Queue build"}
              </button>
              <p className="build-note" aria-live="polite">
                {build?.ok
                  ? `Queued as ${build.file}.`
                  : issues.length > 0
                    ? "Fix the problems above to queue a build."
                    : `Writes the spec to ${queueFolder}/ for the SketchUp machine to build.`}
              </p>
              {build && !build.ok && (
                <ul className="issues">
                  {build.messages.map((m, k) => <li key={k}><p>{m}</p></li>)}
                </ul>
              )}
            </div>

            {(spec.to_confirm?.length ?? 0) > 0 && (
              <div className="confirm">
                <h3 className="sub-title">To confirm</h3>
                <ul>
                  {spec.to_confirm!.map((c, k) => (
                    <li key={k}>
                      <p>{c.note}</p>
                      {c.path && (partIndex(c.path) !== undefined || c.path.startsWith("/envelope")) && (
                        <button type="button" className="link" onClick={() => show(c.path)}>
                          Show in form
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}

function SizeRow(props: {
  id?: string;
  label: string;
  detail: string;
  base: string;
  values: Record<Dim, number>;
  issuesByPath: Map<string, Issue[]>;
  edited: Set<string>;
  onChange: (path: string, value: number) => void;
  selected?: boolean;
  onSelect?: () => void;
  rowIssues?: boolean;
}) {
  const { base, values } = props;
  return (
    <tr
      id={props.id}
      className={[props.selected && "is-selected", props.rowIssues && "has-issue"].filter(Boolean).join(" ") || undefined}
      onClick={props.onSelect}
    >
      <th scope="row">
        <span className="part-id">{props.label}</span>
        <span className="part-detail">{props.detail}</span>
      </th>
      {DIMS.map((d) => {
        const path = `${base}/${d}`;
        const problems = props.issuesByPath.get(path) ?? [];
        return (
          <td key={d}>
            <NumberField
              id={fieldId(path)}
              label={`${props.label} ${DIM_NAMES[d].toLowerCase()}`}
              value={values[d]}
              problems={problems.map((p) => p.message)}
              edited={props.edited.has(path)}
              onCommit={(n) => props.onChange(path, n)}
              onFocus={props.onSelect}
            />
          </td>
        );
      })}
    </tr>
  );
}

function NumberField(props: {
  id: string;
  label: string;
  value: number;
  problems: string[];
  edited: boolean;
  onCommit: (n: number) => void;
  onFocus?: () => void;
}) {
  const [text, setText] = useState(mm(props.value));
  // Follow the spec when it changes from outside (undo, a new file), but keep
  // what the person is typing when it already means the same number.
  useEffect(() => {
    setText((t) => (t.trim() !== "" && Number(t) === props.value ? t : mm(props.value)));
  }, [props.value]);

  const notNumber = text.trim() === "" || !Number.isFinite(Number(text));
  const commit = (raw: string) => {
    setText(raw);
    const n = Number(raw);
    if (raw.trim() !== "" && Number.isFinite(n)) props.onCommit(n);
  };
  const nudge = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const step = (e.shiftKey ? 10 : 1) * (e.key === "ArrowUp" ? 1 : -1);
    commit(mm((notNumber ? props.value : Number(text)) + step));
  };
  const problems = notNumber ? ["Enter a number in millimetres.", ...props.problems] : props.problems;

  return (
    <input
      id={props.id}
      className={["number", props.edited && "is-edited"].filter(Boolean).join(" ")}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={props.label}
      aria-invalid={problems.length > 0}
      title={problems.join("\n") || undefined}
      value={text}
      onChange={(e) => commit(e.target.value)}
      onKeyDown={nudge}
      onFocus={props.onFocus}
    />
  );
}

function TitleBlock({ spec, checkedAgainst }: { spec: Spec; checkedAgainst?: string }) {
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
        <dd className="tabular">{mm(w)} × {mm(d)} × {mm(h)}</dd>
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
        <dd className="tabular">{spec.schema_version}</dd>
      </div>
    </dl>
  );
}
