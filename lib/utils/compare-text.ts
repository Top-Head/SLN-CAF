/**
 * `localeCompare` que aceita valores em falta.
 *
 * Registos criados ou editados offline só têm os campos do formulário: os
 * nomes derivados (`course_nome`, `turma_nome`, ...) só chegam com a próxima
 * sincronização. Ordenar por eles com `a.x.localeCompare(...)` rebentava a
 * página inteira; aqui um valor em falta conta como texto vazio e fica no fim.
 */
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
