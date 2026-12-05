export function formatMammothWarning(message: string): string {
  const unrecognizedStyle = /^Unrecognised paragraph style:\s*['"](.+?)['"](?:\s+\(Style ID:\s*[^)]+\))?\.?$/i.exec(message.trim());
  if (unrecognizedStyle) {
    return `The “${unrecognizedStyle[1]}” paragraph style is not mapped in the study view; review its formatting after import.`;
  }
  return message;
}
