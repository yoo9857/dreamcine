import Foundation

/// 서버 오류 카탈로그. 정본은 `packages/core/src/errors/codes.ts` 이고, 어긋나면 `ContractTests` 가 실패한다.
enum ErrorCode: String, OpenEnum {
    static let fallback = ErrorCode.unknown

    // AUTH
    case authRequired = "E_AUTH_REQUIRED"
    case authInvalidCredentials = "E_AUTH_INVALID_CREDENTIALS"
    case authEmailNotVerified = "E_AUTH_EMAIL_NOT_VERIFIED"
    case authSessionExpired = "E_AUTH_SESSION_EXPIRED"
    case authAccountSuspended = "E_AUTH_ACCOUNT_SUSPENDED"
    case authOauthFailed = "E_AUTH_OAUTH_FAILED"
    // PERM
    case permDenied = "E_PERM_DENIED"
    case permNotOwner = "E_PERM_NOT_OWNER"
    case permAgeRestricted = "E_PERM_AGE_RESTRICTED"
    // USER
    case userNotFound = "E_USER_NOT_FOUND"
    case userHandleTaken = "E_USER_HANDLE_TAKEN"
    case userEmailTaken = "E_USER_EMAIL_TAKEN"
    case userSelfAction = "E_USER_SELF_ACTION"
    // SERIES
    case seriesNotFound = "E_SERIES_NOT_FOUND"
    case seriesLimitExceeded = "E_SERIES_LIMIT_EXCEEDED"
    // EPISODE
    case episodeNotFound = "E_EPISODE_NOT_FOUND"
    case episodeNotPublished = "E_EPISODE_NOT_PUBLISHED"
    case episodeInvalidTransition = "E_EPISODE_INVALID_TRANSITION"
    case episodeAssetNotReady = "E_EPISODE_ASSET_NOT_READY"
    case episodeAiDisclosureRequired = "E_EPISODE_AI_DISCLOSURE_REQUIRED"
    case episodeNumberDuplicate = "E_EPISODE_NUMBER_DUPLICATE"
    case episodeScheduleInPast = "E_EPISODE_SCHEDULE_IN_PAST"
    // UPLOAD
    case uploadSessionNotFound = "E_UPLOAD_SESSION_NOT_FOUND"
    case uploadSessionExpired = "E_UPLOAD_SESSION_EXPIRED"
    case uploadTooLarge = "E_UPLOAD_TOO_LARGE"
    case uploadUnsupportedType = "E_UPLOAD_UNSUPPORTED_TYPE"
    case uploadInvalidPart = "E_UPLOAD_INVALID_PART"
    case uploadPartMissing = "E_UPLOAD_PART_MISSING"
    case uploadAlreadyCompleted = "E_UPLOAD_ALREADY_COMPLETED"
    case uploadAborted = "E_UPLOAD_ABORTED"
    case uploadQuotaExceeded = "E_UPLOAD_QUOTA_EXCEEDED"
    // ASSET
    case assetNotFound = "E_ASSET_NOT_FOUND"
    case assetNotReady = "E_ASSET_NOT_READY"
    // MEDIA
    case mediaProbeFailed = "E_MEDIA_PROBE_FAILED"
    case mediaNoVideoStream = "E_MEDIA_NO_VIDEO_STREAM"
    case mediaNoAudioStream = "E_MEDIA_NO_AUDIO_STREAM"
    case mediaUnsupportedCodec = "E_MEDIA_UNSUPPORTED_CODEC"
    case mediaResolutionTooLow = "E_MEDIA_RESOLUTION_TOO_LOW"
    case mediaDurationTooLong = "E_MEDIA_DURATION_TOO_LONG"
    case mediaTranscodeFailed = "E_MEDIA_TRANSCODE_FAILED"
    case mediaTranscodeTimeout = "E_MEDIA_TRANSCODE_TIMEOUT"
    case mediaDiskFull = "E_MEDIA_DISK_FULL"
    // FEED
    case feedInvalidCursor = "E_FEED_INVALID_CURSOR"
    // SOCIAL
    case socialAlreadyFollowing = "E_SOCIAL_ALREADY_FOLLOWING"
    case socialNotFollowing = "E_SOCIAL_NOT_FOLLOWING"
    case socialBlocked = "E_SOCIAL_BLOCKED"
    // COMMENT
    case commentNotFound = "E_COMMENT_NOT_FOUND"
    case commentTooLong = "E_COMMENT_TOO_LONG"
    case commentDepthExceeded = "E_COMMENT_DEPTH_EXCEEDED"
    case commentDisabled = "E_COMMENT_DISABLED"
    // DM
    case dmNotCreator = "E_DM_NOT_CREATOR"
    case dmClosed = "E_DM_CLOSED"
    case dmFollowersOnly = "E_DM_FOLLOWERS_ONLY"
    case dmConversationNotFound = "E_DM_CONVERSATION_NOT_FOUND"
    case dmTooLong = "E_DM_TOO_LONG"
    // SUBTITLE
    case subtitleNotFound = "E_SUBTITLE_NOT_FOUND"
    case subtitleInProgress = "E_SUBTITLE_IN_PROGRESS"
    // REPORT
    case reportDuplicate = "E_REPORT_DUPLICATE"
    case reportNotFound = "E_REPORT_NOT_FOUND"
    case reportAlreadyResolved = "E_REPORT_ALREADY_RESOLVED"
    // RATE
    case rateLimited = "E_RATE_LIMITED"
    // STORAGE
    case storageUnavailable = "E_STORAGE_UNAVAILABLE"
    case storageObjectNotFound = "E_STORAGE_OBJECT_NOT_FOUND"
    // QUEUE
    case queueUnavailable = "E_QUEUE_UNAVAILABLE"
    // DB
    case dbUnavailable = "E_DB_UNAVAILABLE"
    case dbConflict = "E_DB_CONFLICT"
    // VALIDATION
    case validation = "E_VALIDATION"
    // NOT
    case notFound = "E_NOT_FOUND"
    case notImplemented = "E_NOT_IMPLEMENTED"
    // INTERNAL
    case `internal` = "E_INTERNAL"
    // OFFLINE
    case offline = "E_OFFLINE"
    // PLAYER
    case playerUnsupported = "E_PLAYER_UNSUPPORTED"
    case playerMediaError = "E_PLAYER_MEDIA_ERROR"
    case playerManifestError = "E_PLAYER_MANIFEST_ERROR"
    // 우리 카탈로그에 없는 것 (프록시, Auth.js, 앞으로 추가될 코드)
    case unknown = "UNKNOWN"
}
