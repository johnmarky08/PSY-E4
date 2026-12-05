export function splitMarkedSnippet(
  snippet: string,
): { text: string; marked: boolean }[] {
  const out: { text: string; marked: boolean }[] = [];
  const parts = snippet.split(/(<mark>|<\/mark>)/);
  let marked = false;
  for (const p of parts) {
    if (p === "<mark>") marked = true;
    else if (p === "</mark>") marked = false;
    else if (p) out.push({ text: p, marked });
  }
  return out;
}

export function SnippetText({ snippet }: { snippet: string }) {
  const segments = splitMarkedSnippet(snippet);
  return (
    <span>
      {segments.map((seg, idx) =>
        seg.marked ? (
          <mark
            key={idx}
            className="rounded bg-[#E2F0DA] px-1 py-0.5 font-semibold text-[#0F2E12]"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </span>
  );
}
