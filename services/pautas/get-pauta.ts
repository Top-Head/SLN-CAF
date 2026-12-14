import { API, withQuery } from "../data";
import type { Pauta, PautaParams } from "./type";

export async function getPauta(params: PautaParams, accessToken?: string): Promise<Pauta> {
  const response = await API.get<Pauta>(withQuery("/api/avaliacoes/pautas/", params), {
    accessToken,
    cache: "no-store",
  });
  return response.data;
}
