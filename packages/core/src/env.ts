import { z } from 'zod'

export const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  APP_URL: z.string().url(),
  CAPACITY_TIER: z.enum(['T0', 'T1', 'T2']),

  DATABASE_URL: z.string().startsWith('postgresql://'),
  REDIS_URL: z.string().startsWith('redis://'),

  AUTH_SECRET: z.string().min(32),
  AUTH_GOOGLE_ID: z.string().optional(),
  AUTH_GOOGLE_SECRET: z.string().optional(),
  // 앱의 Google 로그인은 AUTH_GOOGLE_ID(웹 클라이언트 ID)로 켜진다. 아이폰 앱은 자기 ID 를 하나 더 쓴다.
  GOOGLE_SIGN_IN_IOS_CLIENT_ID: z.string().optional(),

  // Apple 로 로그인. CLIENT_ID 가 있어야 켜진다. 나머지 셋은 탈퇴 때 연결을 끊는 데 쓴다.
  APPLE_SIGN_IN_CLIENT_ID: z.string().optional(),
  APPLE_TEAM_ID: z.string().optional(),
  APPLE_SIGN_IN_KEY_ID: z.string().optional(),
  APPLE_SIGN_IN_PRIVATE_KEY: z.string().optional(),

  // 포인트와 VIP. 꺼져 있으면 모든 회차가 지금처럼 열려 있다. (T21)
  REWARDS_ENABLED: z.enum(['true', 'false']).default('false'),
  APP_STORE_BUNDLE_ID: z.string().optional(),
  ADMOB_REWARDED_UNIT_ID: z.string().optional(),

  // Google Play 구독 확인. 앞의 셋이 모두 있어야 켜지고, 뒤의 둘은 갱신·환불 알림을 받는 데 쓴다. (T22)
  PLAY_PACKAGE_NAME: z.string().optional(),
  PLAY_SERVICE_ACCOUNT_EMAIL: z.string().optional(),
  PLAY_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().optional(),
  PLAY_NOTIFICATIONS_AUDIENCE: z.string().optional(),
  PLAY_NOTIFICATIONS_EMAIL: z.string().optional(),

  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET_ORIGINALS: z.string().min(1),
  S3_BUCKET_HLS: z.string().min(1),
  S3_BUCKET_THUMBS: z.string().min(1),
  S3_PUBLIC_OBJECT_ACL: z.enum(['none', 'public-read']).default('none'),

  CDN_BASE_URL: z.string().url(),

  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().email().optional(),

  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(16).default(2),
  FFMPEG_PATH: z.string().default('ffmpeg'),
  FFPROBE_PATH: z.string().default('ffprobe'),
  TMP_DIR: z.string().default('/tmp/aidream'),

  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error'])
    .default('info'),
  METRICS_TOKEN: z.string().min(16).optional(),
  SUBTITLE_ENGINE_TOKEN: z.string().min(32).optional(),
  WORKER_METRICS_PORT: z.coerce.number().int().min(1).max(65_535).default(9100),
})

export type ServerEnv = z.infer<typeof ServerEnvSchema>

export function loadServerEnv(input: unknown = process.env): ServerEnv {
  return ServerEnvSchema.parse(input)
}
