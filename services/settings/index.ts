import { API } from "../data";

export type SystemSettings = {
  system_name: string;
  system_subtitle: string;
  institution_name: string;
  acronym: string;
  email: string;
  phone: string;
  address: string;
  primary_color: string;
  logo: string;
  active_school_year: string | null;
  active_trimester: string | null;
  inactivity_minutes: number;
  min_password_length: number;
  max_login_attempts: number;
  push_notifications: boolean;
  reminder_days: number;
  updated_at?: string;
  updated_by_name?: string | null;
};

export type SystemSettingsPatch = Partial<Omit<SystemSettings, "updated_at" | "updated_by_name">>;

const URL = "/api/settings/";

export async function getSystemSettings() {
  return (await API.get<SystemSettings>(URL, { cache: "no-store" })).data;
}

export async function updateSystemSettings(patch: SystemSettingsPatch, accessToken?: string) {
  return (await API.patch<SystemSettings>(URL, patch, { accessToken })).data;
}
