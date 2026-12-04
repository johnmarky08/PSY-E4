"use client";

// TEST UI — Word import: convert in the browser, preview, then create the draft.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createModule } from "@/actions/modules";
import type { DocxImportResult } from "@/lib/content/docx-import";

export function DocxImport() {
  const [result, setResult] = useState<DocxImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  async function onFile(file: File) {
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const { importDocx } = await import("@/lib/content/docx-import"); // mammoth only loads when needed
      setResult(await importDocx(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>Import from Word</h2>
      <input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
      {busy && <p>Converting…</p>}
      {error && <p role="alert">{error}</p>}
      {result && (
        <div>
          <p>
            <strong>{result.title}</strong>: {result.stats.sections} section(s), {result.stats.images} image(s), {result.stats.terms} detected term(s)
          </p>
          {result.warnings.length > 0 && <ul>{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <button type="button" disabled={pending} onClick={() => start(async () => {
            const res = await createModule({ id: result.moduleId, title: result.title, doc: result.doc });
            if (res.ok) router.push(`/admin/modules/${res.data.id}/edit`);
            else setError(res.message);
          })}>Create draft</button>
        </div>
      )}
    </section>
  );
}
