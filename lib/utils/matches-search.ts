function normalize(value: string | null | undefined) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

/** Pesquisa sem distinguir maiúsculas nem acentos. */
export function matchesSearch(query: string, ...fields: (string | null | undefined)[]) {
  if (!query) return true;
  const q = normalize(query);
  return fields.some((field) => normalize(field).includes(q));
}
