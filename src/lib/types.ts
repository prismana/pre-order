export interface AuthUser {
  id: number;
  username: string;
}

export interface AppVariables {
  user: AuthUser;
  sessionId: string;
  csrfToken: string;
  formBody: Record<string, string | File>;
}

export type AppEnv = { Variables: AppVariables };
