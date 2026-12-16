import { API, withQuery } from "../data";
import type { ManagedAccessCodeListParams, PaginatedManagedAccessCodes } from "./type";

export async function getAccessCodes(
  params: ManagedAccessCodeListParams = {},
  accessToken?: string,
): Promise<PaginatedManagedAccessCodes> {
  const response = await API.get<PaginatedManagedAccessCodes>(
    withQuery("/api/acess-code/codes/", params),
    { accessToken, cache: "no-store" },
  );

  return response.data;
}
