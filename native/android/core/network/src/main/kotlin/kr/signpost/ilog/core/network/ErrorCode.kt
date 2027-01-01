package kr.signpost.ilog.core.network

/** 서버 오류 카탈로그. 정본은 `packages/core/src/errors/codes.ts` 이고, 어긋나면 `:checks` 의 계약 검사가 실패한다. */
enum class ErrorCode(val wire: String) {
    AuthRequired("E_AUTH_REQUIRED"),
    AuthInvalidCredentials("E_AUTH_INVALID_CREDENTIALS"),
    AuthEmailNotVerified("E_AUTH_EMAIL_NOT_VERIFIED"),
    AuthSessionExpired("E_AUTH_SESSION_EXPIRED"),
    AuthAccountSuspended("E_AUTH_ACCOUNT_SUSPENDED"),
    AuthOauthFailed("E_AUTH_OAUTH_FAILED"),

    PermDenied("E_PERM_DENIED"),
    PermNotOwner("E_PERM_NOT_OWNER"),
    PermAgeRestricted("E_PERM_AGE_RESTRICTED"),

    UserNotFound("E_USER_NOT_FOUND"),
    UserHandleTaken("E_USER_HANDLE_TAKEN"),
    UserEmailTaken("E_USER_EMAIL_TAKEN"),
    UserSelfAction("E_USER_SELF_ACTION"),

    SeriesNotFound("E_SERIES_NOT_FOUND"),
    SeriesLimitExceeded("E_SERIES_LIMIT_EXCEEDED"),

    EpisodeNotFound("E_EPISODE_NOT_FOUND"),
    EpisodeNotPublished("E_EPISODE_NOT_PUBLISHED"),
    EpisodeInvalidTransition("E_EPISODE_INVALID_TRANSITION"),
    EpisodeAssetNotReady("E_EPISODE_ASSET_NOT_READY"),
    EpisodeAiDisclosureRequired("E_EPISODE_AI_DISCLOSURE_REQUIRED"),
    EpisodeNumberDuplicate("E_EPISODE_NUMBER_DUPLICATE"),
    EpisodeScheduleInPast("E_EPISODE_SCHEDULE_IN_PAST"),

    UploadSessionNotFound("E_UPLOAD_SESSION_NOT_FOUND"),
    UploadSessionExpired("E_UPLOAD_SESSION_EXPIRED"),
    UploadTooLarge("E_UPLOAD_TOO_LARGE"),
    UploadUnsupportedType("E_UPLOAD_UNSUPPORTED_TYPE"),
    UploadInvalidPart("E_UPLOAD_INVALID_PART"),
    UploadPartMissing("E_UPLOAD_PART_MISSING"),
    UploadAlreadyCompleted("E_UPLOAD_ALREADY_COMPLETED"),
    UploadAborted("E_UPLOAD_ABORTED"),
    UploadQuotaExceeded("E_UPLOAD_QUOTA_EXCEEDED"),

    AssetNotFound("E_ASSET_NOT_FOUND"),
    AssetNotReady("E_ASSET_NOT_READY"),

    MediaProbeFailed("E_MEDIA_PROBE_FAILED"),
    MediaNoVideoStream("E_MEDIA_NO_VIDEO_STREAM"),
    MediaNoAudioStream("E_MEDIA_NO_AUDIO_STREAM"),
    MediaUnsupportedCodec("E_MEDIA_UNSUPPORTED_CODEC"),
    MediaResolutionTooLow("E_MEDIA_RESOLUTION_TOO_LOW"),
    MediaDurationTooLong("E_MEDIA_DURATION_TOO_LONG"),
    MediaTranscodeFailed("E_MEDIA_TRANSCODE_FAILED"),
    MediaTranscodeTimeout("E_MEDIA_TRANSCODE_TIMEOUT"),
    MediaDiskFull("E_MEDIA_DISK_FULL"),

    FeedInvalidCursor("E_FEED_INVALID_CURSOR"),

    SocialAlreadyFollowing("E_SOCIAL_ALREADY_FOLLOWING"),
    SocialNotFollowing("E_SOCIAL_NOT_FOLLOWING"),
    SocialBlocked("E_SOCIAL_BLOCKED"),

    CommentNotFound("E_COMMENT_NOT_FOUND"),
    CommentTooLong("E_COMMENT_TOO_LONG"),
    CommentDepthExceeded("E_COMMENT_DEPTH_EXCEEDED"),
    CommentDisabled("E_COMMENT_DISABLED"),

    DmNotCreator("E_DM_NOT_CREATOR"),
    DmClosed("E_DM_CLOSED"),
    DmFollowersOnly("E_DM_FOLLOWERS_ONLY"),
    DmConversationNotFound("E_DM_CONVERSATION_NOT_FOUND"),
    DmTooLong("E_DM_TOO_LONG"),

    SubtitleNotFound("E_SUBTITLE_NOT_FOUND"),
    SubtitleInProgress("E_SUBTITLE_IN_PROGRESS"),

    ReportDuplicate("E_REPORT_DUPLICATE"),
    ReportNotFound("E_REPORT_NOT_FOUND"),
    ReportAlreadyResolved("E_REPORT_ALREADY_RESOLVED"),

    RateLimited("E_RATE_LIMITED"),

    StorageUnavailable("E_STORAGE_UNAVAILABLE"),
    StorageObjectNotFound("E_STORAGE_OBJECT_NOT_FOUND"),

    QueueUnavailable("E_QUEUE_UNAVAILABLE"),

    DbUnavailable("E_DB_UNAVAILABLE"),
    DbConflict("E_DB_CONFLICT"),

    Validation("E_VALIDATION"),

    NotFound("E_NOT_FOUND"),

    Internal("E_INTERNAL"),

    NotImplemented("E_NOT_IMPLEMENTED"),

    Offline("E_OFFLINE"),

    PlayerUnsupported("E_PLAYER_UNSUPPORTED"),
    PlayerMediaError("E_PLAYER_MEDIA_ERROR"),
    PlayerManifestError("E_PLAYER_MANIFEST_ERROR"),

    /** 우리 카탈로그에 없는 것 (프록시, Auth.js, 앞으로 추가될 코드) */
    Unknown(""),
    ;

    companion object {
        private val byWire = entries.associateBy { it.wire }

        fun of(raw: String) = byWire[raw] ?: Unknown
    }
}
