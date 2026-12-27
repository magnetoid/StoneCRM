"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import type { Spec } from "../../spec/layout.ts";
import { cemeteryRules, findSection } from "../../spec/rules.ts";
import { validateSpec, type Issue } from "../../spec/validator.ts";
import { DIMS, looksLikeSpec, setNumber, setSection } from "../lib/edit.ts";
import type { SpecFile } from "../lib/specs.ts";
import { queueBuild, type BuildResult } from "./actions";
import { DIM_NAMES, SizeRow, fieldId } from "./sizes";
import { TitleBlock } from "./title-block";
import { Viewer } from "./viewer";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type Loaded = { key: string; label: string; original: Spec; count: number };

const partIndex = (path?: string) => {
  const m = path && /^\/parts\/(\d+)(\/|$)/.exec(path);
  return m ? Number(m[1]) : undefined;
};
const words = (s: string) => s.replace(/_/g, " ");

export function Editor({
  specs,
  queueFolder,
  canBuild,
}: {
  specs: SpecFile[];
  queueFolder: string;
  /** Only the owner and the drafter may send a design to SketchUp. */
  canBuild: boolean;
}) {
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
      <header className="flex flex-wrap items-center gap-x-7 gap-y-3 border-b border-border bg-card py-3 pl-5 pr-17 @max-[760px]:pl-4 @max-[760px]:pr-15">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="-ml-1.5" />
          <h1 className="font-heading text-[1.1875rem] font-semibold tracking-[0.01em]">Monument preview</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 @max-[760px]:w-full">
          <div className="flex min-w-0 items-center gap-2 @max-[760px]:w-full">
            <Label htmlFor="spec-select" className="text-[0.8125rem] font-normal text-muted-foreground">
              Spec
            </Label>
            <NativeSelect
              id="spec-select"
              className="min-w-0 @max-[760px]:flex-1"
              value={loaded?.key.startsWith("file/") ? "" : (loaded?.key ?? "")}
              onChange={(e) => chooseSpec(e.target.value)}
            >
              {loaded?.key.startsWith("file/") && <NativeSelectOption value="">{loaded.label}</NativeSelectOption>}
              {groups.map((g) => (
                <NativeSelectOptGroup key={g} label={g}>
                  {usable.filter((s) => s.group === g).map((s) => (
                    <NativeSelectOption key={s.id} value={s.id}>{s.label}</NativeSelectOption>
                  ))}
                </NativeSelectOptGroup>
              ))}
            </NativeSelect>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
            Open file
          </Button>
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
            <Button type="button" variant="outline" size="sm" onClick={reset}>
              Undo {edited.size === 1 ? "1 change" : `${edited.size} changes`}
            </Button>
          )}
        </div>
        {fileError && <p className="basis-full text-[0.8125rem] text-destructive" role="alert">{fileError}</p>}
      </header>

      {!spec ? (
        <div className="grid place-items-center p-10 text-muted-foreground">
          <p>No spec files found in spec/reference. Open a spec file to start.</p>
        </div>
      ) : (
        <div className="workspace">
          <section className="panel form-panel" aria-labelledby="sizes-title">
            <h2 id="sizes-title" className="mb-3 flex items-baseline gap-2.5 font-heading text-[1.1875rem] font-semibold">
              Sizes <span className="font-sans text-[0.8125rem] font-normal text-muted-foreground">mm</span>
            </h2>
            <Table className="text-[0.9375rem]">
              <TableHeader className="[&_tr]:border-b-foreground">
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col"><span className="sr-only">Part</span></TableHead>
                  {DIMS.map((d) => (
                    <TableHead key={d} scope="col" className="h-auto px-1 pb-1.5 text-right text-[0.8125rem] font-medium text-muted-foreground">
                      {DIM_NAMES[d]}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <SizeRow
                  label="Envelope"
                  detail="overall"
                  base="/envelope"
                  values={spec.envelope}
                  issuesByPath={issuesByPath}
                  edited={edited}
                  onChange={change}
                  rowIssues={issuesByPath.has("/envelope")}
                  ruled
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
              </TableBody>
            </Table>

            <div className="mt-[22px] grid gap-1.5">
              <Label htmlFor="section-select" className="text-[0.8125rem] font-normal text-muted-foreground">
                Cemetery section
              </Label>
              <NativeSelect id="section-select" className="w-full" value={sectionValue} onChange={(e) => changeSection(e.target.value)}>
                <NativeSelectOption value="">None: general rules only</NativeSelectOption>
                {!knownSection && sectionValue && <NativeSelectOption value={sectionValue}>Unknown: {sectionValue}</NativeSelectOption>}
                {cemeteryRules.cemeteries.map((c) => (
                  <NativeSelectOptGroup key={c.id} label={c.name}>
                    {c.sections.map((s) => (
                      <NativeSelectOption key={s.id} value={`${c.id}/${s.id}`}>{s.name}</NativeSelectOption>
                    ))}
                  </NativeSelectOptGroup>
                ))}
              </NativeSelect>
            </div>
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
            <h2 id="checks-title" className="mb-3 flex items-baseline gap-2.5 font-heading text-[1.1875rem] font-semibold">
              Checks{" "}
              {issues.length > 0 && (
                <Badge variant="destructive" className="self-center font-sans">
                  {issues.length === 1 ? "1 problem" : `${issues.length} problems`}
                </Badge>
              )}
            </h2>
            <p className="mb-3.5 text-[0.8125rem] text-muted-foreground">
              {result?.checkedAgainst
                ? `Checked against ${result.checkedAgainst} and the general rules.`
                : "Checked against the general rules. Choose a cemetery section to check its rules too."}
            </p>

            <div aria-live="polite">
              {issues.length === 0 ? (
                <Alert role={undefined} className={ALL_CLEAR}>
                  <p>No problems. The spec is ready to build.</p>
                </Alert>
              ) : (
                <ul className="grid gap-2">
                  {issues.map((issue, k) => (
                    <li key={`${issue.code}-${issue.path}-${k}`}>
                      <Alert role={undefined} variant="destructive" className={PROBLEM}>
                        <p>{issue.message}</p>
                        {(partIndex(issue.path) !== undefined || issue.path.startsWith("/envelope")) && (
                          <ShowInForm onClick={() => show(issue.path)} />
                        )}
                      </Alert>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {canBuild && (
            <div className="mt-[22px] mb-[26px] grid gap-2">
              <Separator className="mb-2.5 bg-foreground" />
              <Button
                type="button"
                className="h-auto w-full py-2.5 text-[0.9375rem] font-semibold"
                disabled={issues.length > 0 || building}
                onClick={queue}
              >
                {building ? "Queueing build" : "Queue build"}
              </Button>
              <p className="text-[0.8125rem] text-muted-foreground" aria-live="polite">
                {build?.ok
                  ? `Queued as ${build.file}.`
                  : issues.length > 0
                    ? "Fix the problems above to queue a build."
                    : `Writes the spec to ${queueFolder}/ for the SketchUp machine to build.`}
              </p>
              {build && !build.ok && (
                <ul className="grid gap-2">
                  {build.messages.map((m, k) => (
                    <li key={k}>
                      <Alert role={undefined} variant="destructive" className={PROBLEM}>
                        <p>{m}</p>
                      </Alert>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            )}

            {(spec.to_confirm?.length ?? 0) > 0 && (
              <div>
                <h3 className="mb-2 text-[0.9375rem] font-semibold">To confirm</h3>
                <ul className="grid gap-2">
                  {spec.to_confirm!.map((c, k) => (
                    <li key={k} className="border-l-2 border-border pt-1.5 pb-2 pl-3 text-[0.8125rem]">
                      <p>{c.note}</p>
                      {c.path && (partIndex(c.path) !== undefined || c.path.startsWith("/envelope")) && (
                        <ShowInForm onClick={() => show(c.path)} />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/** Ruled like a redline note on a drawing: a left bar and a light wash. */
const PROBLEM =
  "block rounded-none border-0 border-l-[3px] border-l-destructive bg-redline-wash px-3 py-2 text-[0.8125rem] text-foreground";
const ALL_CLEAR =
  "block rounded-none border-0 border-l-[3px] border-l-ok bg-ok-wash px-3 py-2.5 text-[0.9375rem] font-medium text-ok";

function ShowInForm({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      className="mt-1 h-auto p-0 text-[0.8125rem] font-normal underline underline-offset-2"
      onClick={onClick}
    >
      Show in form
    </Button>
  );
}
