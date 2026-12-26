export type Profile = {
  displayName: string;
  role: string;
  institution: string;
  phone?: string;
  email?: string;
  avatar?: string | null;
};

export type ProfileField = { label: string; value: string };
