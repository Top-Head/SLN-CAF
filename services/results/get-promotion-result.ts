import { API, withQuery } from "../data";
import type { PromotionResult, YearResultParams } from "./type";

export async function getPromotionResult(
  params: YearResultParams,
  accessToken?: string,
): Promise<PromotionResult> {
  const response = await API.get<PromotionResult>(
    withQuery("/api/avaliacoes/results/promotion/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
