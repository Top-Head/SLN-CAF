import { API, withQuery, type Paginated } from "../data";
import type { LaunchOverview, LaunchPeriod, LaunchPeriodPayload } from "./type";

const BASE = "/api/avaliacoes/launch-periods/";
const detail = (id: string) => `${BASE}${encodeURIComponent(id)}/`;

/** `GET /launch-periods/?trimester=` — todos os prazos individuais do trimestre. */
export async function getLaunchPeriods(trimester: string, accessToken?: string) {
  const items: LaunchPeriod[] = [];
  for (let page = 1; ; page++) {
    const response = await API.get<Paginated<LaunchPeriod> | LaunchPeriod[]>(
      withQuery(BASE, { trimester, page, page_size: 100 }),
      { accessToken, cache: "no-store" },
    );
    const data = response.data;
    if (Array.isArray(data)) return data;
    items.push(...data.results);
    if (!data.next) return items;
  }
}

/** `GET /launch-periods/overview/?trimester=` — prazo em vigor e progresso por turma-disciplina. */
export async function getLaunchOverview(trimester: string, accessToken?: string) {
  const response = await API.get<LaunchOverview>(withQuery(`${BASE}overview/`, { trimester }), {
    accessToken,
    cache: "no-store",
  });
  return response.data;
}

export async function createLaunchPeriod(payload: LaunchPeriodPayload, accessToken?: string) {
  return (await API.post<LaunchPeriod>(BASE, payload, { accessToken })).data;
}

export async function patchLaunchPeriod(
  id: string,
  payload: Partial<LaunchPeriodPayload>,
  accessToken?: string,
) {
  return (await API.patch<LaunchPeriod>(detail(id), payload, { accessToken })).data;
}

export async function deleteLaunchPeriod(id: string, accessToken?: string) {
  await API.delete(detail(id), { accessToken });
}
