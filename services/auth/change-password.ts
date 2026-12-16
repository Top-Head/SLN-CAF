import { API, ApiError } from "../data";
import type { ChangePasswordPayload, RefreshResult } from "./type";

type ChangePasswordResponse = {
  access_token?: string;
  refresh_token?: string;
};

export async function changePassword(
  payload: ChangePasswordPayload,
  accessToken: string,
): Promise<RefreshResult> {
  const response = await API.post<ChangePasswordResponse>(
    "/api/auth/change-password/",
    {
      current_password: payload.currentPassword,
      new_password: payload.newPassword,
      confirm_password: payload.confirmPassword,
    },
    { accessToken },
  );

  const { access_token: access, refresh_token: refresh } = response.data;
  if (!access || !refresh) {
    throw new ApiError("Resposta inválida ao alterar a palavra-passe.", 500, response.data);
  }
  return { access, refresh };
}
