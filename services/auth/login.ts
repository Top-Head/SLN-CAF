import { API } from "../data";
import { enrichTeacherUser } from "./enrich-teacher-user";
import {
  normalizeSession,
  type LoginApiResponse,
} from "./normalize-session";
import type { AuthSession, LoginPayload } from "./type";

export async function login(payload: LoginPayload): Promise<AuthSession> {
  const response = await API.post<LoginApiResponse>("/api/auth/login/", {
    identifier: payload.identifier,
    password: payload.password,
  });

  // Ao entrar com o telefone não há email conhecido para usar como recurso.
  const fallbackEmail = payload.identifier.includes("@") ? payload.identifier : "";
  const session = normalizeSession(response.data, fallbackEmail);

  return {
    ...session,
    user: await enrichTeacherUser(session.user, session.access),
  };
}
