export function compareText(
  a: string | null | undefined,
  b: string | null | undefined,
  locales?: string | string[],
  options?: Intl.CollatorOptions,
): number {
  const left = a ?? "";
  const right = b ?? "";
  if (!left || !right) return left ? -1 : right ? 1 : 0;
  return left.localeCompare(right, locales, options);
}
