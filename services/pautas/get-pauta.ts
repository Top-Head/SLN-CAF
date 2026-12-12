import { API, withQuery } from "../data";
import type { Pauta, PautaParams } from "./type";

/** `GET /api/avaliacoes/pautas/` — pauta trimestral de uma turma (calculada no servidor). */
export async function getPauta(params: PautaParams, accessToken?: string): Promise<Pauta> {
  const response = await API.get<Pauta>(withQuery("/api/avaliacoes/pautas/", params), {
    accessToken,
    cache: "no-store",
  });
  return response.data;
}
