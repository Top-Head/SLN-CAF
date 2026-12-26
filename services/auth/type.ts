export type AuthUser = {
  id?: string | number;
  name?: string;
  nome?: string;
  username?: string;
  full_name?: string;
  email: string;
  role?: string;
};

export type LoginPayload = {
  identifier: string;
  password: string;
  remember?: boolean;
};

export type AuthSession = {
  access: string;
  refresh: string;
  user: AuthUser;
};

export type RefreshResult = {
  access: string;
  refresh: string;
};

export type PasswordResetPayload = {
  email: string;
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type ConfirmPasswordPayload = {
  token: string;
  newPassword: string;
  confirmPassword: string;
};

export type AuthStatus = "authenticated" | "unauthenticated";

export type SessionEnd = "logout" | "expired";

export type AuthState = {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  status: AuthStatus;
  hydrated: boolean;
  endedBy: SessionEnd | null;
};
