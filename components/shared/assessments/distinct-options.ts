import { compareText } from "@/lib/utils/compare-text";

/** Opções únicas (valor → texto) tiradas dos próprios registos, para os filtros. */
export function distinctOptions<T>(
  items: T[],
  value: (item: T) => string | number | null | undefined,
  label: (item: T) => string | null | undefined,
) {
  const seen = new Map<string, string>();
  for (const item of items) {
    const v = value(item);
    const text = label(item);
    if (v !== null && v !== undefined && v !== "" && text && !seen.has(String(v))) {
      seen.set(String(v), text);
    }
  }
  return [...seen]
    .map(([v, l]) => ({ value: v, label: l }))
    .sort((a, b) => compareText(a.label, b.label, "pt", { numeric: true }));
}
