/** Play 결제를 확인하는 데 필요한 값. 하나라도 없으면 이 서버는 Play 구독을 받지 않는다. */
export interface PlayStoreSettings {
  readonly packageName: string
  readonly accountEmail: string
  readonly privateKey: string
}

/** Pub/Sub 이 보내는 알림의 본인 확인에 쓰는 값. */
export interface PlayNotificationSettings {
  readonly audience: string
  readonly senderEmail: string
}

function env(name: string): string | null {
  const value = process.env[name]?.trim()
  return value === undefined || value === '' ? null : value
}

export function playStoreSettings(): PlayStoreSettings | null {
  const packageName = env('PLAY_PACKAGE_NAME')
  const accountEmail = env('PLAY_SERVICE_ACCOUNT_EMAIL')
  const privateKey = env('PLAY_SERVICE_ACCOUNT_PRIVATE_KEY')
  if (packageName === null || accountEmail === null || privateKey === null) {
    return null
  }
  return {
    packageName,
    accountEmail,
    privateKey: privateKey.replaceAll('\\n', '\n'),
  }
}

export function playNotificationSettings(): PlayNotificationSettings | null {
  const audience = env('PLAY_NOTIFICATIONS_AUDIENCE')
  const senderEmail = env('PLAY_NOTIFICATIONS_EMAIL')
  return audience === null || senderEmail === null
    ? null
    : { audience, senderEmail: senderEmail.toLowerCase() }
}
