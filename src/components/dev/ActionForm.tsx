"use client";

// TEST UI ONLY — a generic form that turns inputs into an object and calls a
// Server Action. The frontend team will replace these with real forms
// (react-hook-form + the zod schemas in src/lib/validation).
import { useState, useTransition, type FormEvent } from "react";
import { dialog } from "@/components/ui/Dialog";
import { CheckCircle2 } from "lucide-react";
import type { ActionResult } from "@/lib/result";

export type Field = {
  name: string;
  label?: string;
  type?:
    | "text"
    | "email"
    | "password"
    | "number"
    | "checkbox"
    | "textarea"
    | "json"
    | "csv"
    | "csv-number"
    | "select"
    | "multiselect"
    | "datetime"
    | "hidden";
  options?: { value: string; label: string }[];
  defaultValue?: string | number | boolean | string[] | Record<string, unknown>;
  placeholder?: string;
};

type AnyAction = (input: never) => Promise<ActionResult<unknown> | void>;

export function ActionForm({
  action,
  fields,
  fixed,
  submitLabel = "Submit",
  passField,
}: {
  action: AnyAction;
  fields: Field[];
  /** Values merged into the payload (e.g. moduleId). */
  fixed?: Record<string, unknown>;
  submitLabel?: string;
  /** If set, call the action with only this field's value instead of an object. */
  passField?: string;
}) {
  const [result, setResult] = useState<unknown>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const payload: Record<string, unknown> = { ...fixed };
    try {
      for (const f of fields) {
        const raw = form.get(f.name);
        switch (f.type) {
          case "checkbox":
            payload[f.name] = raw === "on";
            break;
          case "number":
            payload[f.name] = raw === "" || raw === null ? null : Number(raw);
            break;
          case "json":
            payload[f.name] = raw ? JSON.parse(String(raw)) : undefined;
            break;
          case "csv":
            payload[f.name] = String(raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
            break;
          case "csv-number":
            payload[f.name] = String(raw ?? "").split(",").map((s) => s.trim()).filter(Boolean).map(Number);
            break;
          case "multiselect":
            payload[f.name] = form.getAll(f.name).map(String);
            break;
          case "datetime":
            payload[f.name] = raw ? new Date(String(raw)).toISOString() : undefined;
            break;
          default:
            payload[f.name] = raw === null || raw === "" ? undefined : String(raw);
        }
      }
    } catch {
      setResult({ ok: false, message: "Invalid JSON in one of the fields." });
      return;
    }
    start(async () => {
      const arg = passField ? payload[passField] : payload;
      const res = await (action as (input: unknown) => Promise<unknown>)(arg);
      setResult(res ?? { ok: true });
    });
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 8, maxWidth: 560, margin: "8px 0" }}>
      {fields.map((f) => (
        <FieldInput key={f.name} field={f} />
      ))}
      <button type="submit" disabled={pending} className="cursor-pointer">
        {pending ? "Working…" : submitLabel}
      </button>
      {result !== null && <pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{JSON.stringify(result, null, 2)}</pre>}
    </form>
  );
}

function FieldInput({ field: f }: { field: Field }) {
  const label = f.label ?? f.name;
  if (f.type === "hidden") return <input type="hidden" name={f.name} defaultValue={String(f.defaultValue ?? "")} />;
  if (f.type === "checkbox") {
    return (
      <label>
        <input type="checkbox" name={f.name} defaultChecked={Boolean(f.defaultValue)} className="cursor-pointer" /> {label}
      </label>
    );
  }
  if (f.type === "textarea" || f.type === "json") {
    return (
      <label>
        {label}
        <textarea
          name={f.name}
          rows={f.type === "json" ? 6 : 3}
          defaultValue={typeof f.defaultValue === "string" ? f.defaultValue : f.defaultValue !== undefined ? JSON.stringify(f.defaultValue, null, 2) : ""}
          placeholder={f.placeholder}
          style={{ width: "100%", fontFamily: f.type === "json" ? "monospace" : undefined }}
        />
      </label>
    );
  }
  if (f.type === "select" || f.type === "multiselect") {
    return (
      <label>
        {label}
        <select
          name={f.name}
          multiple={f.type === "multiselect"}
          defaultValue={f.defaultValue as string | string[] | undefined}
          style={{ width: "100%" }} className="cursor-pointer"
        >
          {f.type === "select" && <option value="">—</option>}
          {(f.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <label>
      {label}
      <input
        name={f.name}
        type={f.type === "datetime" ? "datetime-local" : f.type === "csv" || f.type === "csv-number" ? "text" : (f.type ?? "text")}
        defaultValue={f.defaultValue !== undefined ? String(f.defaultValue) : undefined}
        placeholder={f.placeholder ?? (f.type?.startsWith("csv") ? "comma, separated" : undefined)}
        style={{ width: "100%" }}
      />
    </label>
  );
}

/** One-click action with a fixed argument (e.g. delete, publish). */
export function ActionButton({
  action,
  arg,
  label,
  confirmText,
}: {
  action: AnyAction;
  arg?: unknown;
  label: string;
  confirmText?: string;
}) {
  const [result, setResult] = useState<unknown>(null);
  const [pending, start] = useTransition();
  return (
    <span style={{ display: "inline-flex", gap: 6, alignItems: "center", marginRight: 8 }}>
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (
            confirmText &&
            !(await dialog.confirm({ title: "Please Confirm", message: confirmText, confirmLabel: label, tone: "warning" }))
          ) {
            return;
          }
          start(async () => setResult((await (action as (a: unknown) => Promise<unknown>)(arg)) ?? { ok: true }));
        }} className="cursor-pointer"
      >
        {pending ? "..." : label}
      </button>
      {result !== null && (
        <small className="inline-flex items-center gap-1">
          {(result as { ok?: boolean; message?: string }).ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-green-700" strokeWidth={2} aria-label="Success" />
          ) : (
            (result as { message?: string }).message
          )}
        </small>
      )}
    </span>
  );
}
