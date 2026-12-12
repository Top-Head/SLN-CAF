import { API, withQuery } from "../data";

export type NotificationLevel = "info" | "success" | "warning" | "danger";

export type AppNotification = {
  id: string;
  /** Assunto: uma notificação nova com a mesma chave substitui a anterior. */
  key: string;
  level: NotificationLevel;
  title: string;
  message: string;
  /** Página da aplicação a abrir ao clicar (ex.: "/periodos-de-lancamento"). */
  link: string;
  created_at: string;
  read_at: string | null;
  read: boolean;
};

export type NotificationList = { unread_count: number; results: AppNotification[] };

const BASE = "/api/notifications/";
const detail = (id: string) => `${BASE}${encodeURIComponent(id)}/`;

/** `GET /api/notifications/` — as mais recentes e o número de não lidas. */
export async function getNotifications(accessToken?: string, params: { unread?: boolean } = {}) {
  const response = await API.get<NotificationList>(withQuery(BASE, params), { accessToken, cache: "no-store" });
  return response.data;
}

export async function markNotificationRead(id: string, accessToken?: string) {
  return (await API.post<AppNotification>(`${detail(id)}read/`, {}, { accessToken })).data;
}

export async function markAllNotificationsRead(accessToken?: string) {
  await API.post(`${BASE}read-all/`, {}, { accessToken });
}

export async function deleteNotification(id: string, accessToken?: string) {
  await API.delete(detail(id), { accessToken });
}
