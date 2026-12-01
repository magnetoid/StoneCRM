"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { Issue } from "../../spec/validator.ts";
import { DIMS, type Dim } from "../lib/edit.ts";
import { Input } from "@/components/ui/input";
import { TableCell, TableHead, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const DIM_NAMES: Record<Dim, string> = { w: "Width", d: "Depth", h: "Height" };
export const fieldId = (path: string) => `field${path.replace(/\//g, "-")}`;
export const mm = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 100) / 100) : "?");

export function SizeRow(props: {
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
  /** The envelope row is ruled off from the parts with an ink line. */
  ruled?: boolean;
}) {
  const { base, values } = props;
  return (
    <TableRow
      id={props.id}
      className={cn("cursor-default hover:bg-transparent", props.ruled ? "border-b-foreground" : "border-b-border")}
      onClick={props.onSelect}
    >
      <TableHead
        scope="row"
        className={cn(
          "h-auto py-2 pr-2 pl-0 align-middle font-normal whitespace-normal",
          props.selected && "pl-2.5 shadow-[inset_3px_0_0_var(--destructive)]",
        )}
      >
        <span
          className={cn(
            "block font-semibold [overflow-wrap:anywhere]",
            props.rowIssues &&
              "after:ml-1.5 after:inline-block after:size-[7px] after:rounded-full after:bg-destructive after:align-[2px] after:content-['']",
          )}
        >
          {props.label}
        </span>
        <span className="block text-xs text-muted-foreground">{props.detail}</span>
      </TableHead>
      {DIMS.map((d) => {
        const path = `${base}/${d}`;
        const problems = props.issuesByPath.get(path) ?? [];
        return (
          <TableCell key={d} className="w-[76px] px-1 py-1.5">
            <NumberField
              id={fieldId(path)}
              label={`${props.label} ${DIM_NAMES[d].toLowerCase()}`}
              value={values[d]}
              problems={problems.map((p) => p.message)}
              edited={props.edited.has(path)}
              onCommit={(n) => props.onChange(path, n)}
              onFocus={props.onSelect}
            />
          </TableCell>
        );
      })}
    </TableRow>
  );
}

export function NumberField(props: {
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
    <Input
      id={props.id}
      className={cn(
        "bg-white px-[7px] text-right text-[0.9375rem] tabular-nums hover:border-muted-foreground md:text-[0.9375rem]",
        "aria-invalid:bg-redline-wash",
        // A solid ink outline on focus, so a field with a problem (red border and ring)
        // still shows where the focus is. shadcn's grey ring is too faint for that.
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:outline-solid",
        props.edited && "border-b-2 border-b-primary",
      )}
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
