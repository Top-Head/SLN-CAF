import { API, withQuery, type Paginated } from "../data";
import type { LaunchStatusPage, LaunchStatusQuery } from "./type";

/**
 * Estado do lançamento de notas por professor e turma.
 *
 * A resposta paginada traz também `filters` e `status_counts`, por isso é
 * devolvida inteira como um único item (a store guarda a página toda).
 */
export async function getLaunchStatus(
  params: LaunchStatusQuery = {},
  accessToken?: string,
): Promise<Paginated<LaunchStatusPage>> {
  const response = await API.get<LaunchStatusPage>(
    withQuery("/api/avaliacoes/admin-dashboard/launch-status/", params),
    { accessToken, cache: "no-store" },
  );

  return { count: 1, next: null, previous: null, results: [response.data] };
}
