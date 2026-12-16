import { API } from "../data";

export async function setTeacherPassword(
  id: string,
  payload: { newPassword: string; confirmPassword: string },
  accessToken?: string,
): Promise<void> {
  await API.post<void>(
    `/api/auth/teachers/${encodeURIComponent(id)}/set-password/`,
    { new_password: payload.newPassword, confirm_password: payload.confirmPassword },
    { accessToken },
  );
}
