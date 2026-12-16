import { API, toPaginated, withQuery } from "../data";
import type { MiniPautaParams, PaginatedMiniPautas } from "./type";

export async function getMiniPautas(
  params: MiniPautaParams,
  accessToken?: string,
): Promise<PaginatedMiniPautas> {
  const response = await API.get<unknown>(
    withQuery("/api/teacher/mini-pautas/", params),
    { accessToken, cache: "no-store" },
  );

  return toPaginated(response.data);
}
