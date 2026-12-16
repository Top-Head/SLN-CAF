import { API, withQuery } from "../data";

export type NotificationLevel = "info" | "success" | "warning" | "danger";

export type AppNotification = {
  id: string;
  key: string;
  level: NotificationLevel;
  title: string;
  message: string;
  link: string;
  created_at: string;
  read_at: string | null;
  read: boolean;
};

export type NotificationList = { unread_count: number; results: AppNotification[] };

const BASE = "/api/notifications/";
const detail = (id: string) => `${BASE}${encodeURIComponent(id)}/`;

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
