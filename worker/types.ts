export interface Env {
  DB: D1Database;
  GEMINI_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  OAUTH_STATE_SECRET?: string;
  GUEST_SIGNING_SECRET?: string;
  WORKER_URL?: string;
  FRONTEND_ORIGIN?: string;
  ALLOWED_ORIGINS?: string;
  ALLOWED_REDIRECT_URIS?: string;
  NODE_ENV?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSCODE?: string;
  YOUTUBE_API_KEY?: string;
}

export interface RequestContextMeta {
  request: Request;
  env: Env;
  ctx: ExecutionContext;
}
