import Foundation

enum NotificationKind: String, OpenEnum, CaseIterable {
    case newEpisode = "NEW_EPISODE", newFollower = "NEW_FOLLOWER", newComment = "NEW_COMMENT", newLike = "NEW_LIKE"
    case transcodeDone = "TRANSCODE_DONE", transcodeFailed = "TRANSCODE_FAILED", publishFailed = "PUBLISH_FAILED"
    case moderation = "MODERATION", subtitleDone = "SUBTITLE_DONE", subtitleFailed = "SUBTITLE_FAILED"
    case unknown
    static let fallback = NotificationKind.unknown
}

struct NotificationPayload: Decodable, Hashable, Sendable {
    let actorId: String?
    let episodeId: String?
    let seriesId: String?
    let commentId: String?
    let assetId: String?
    let errorCode: ErrorCode?
    let targetType: String?
    let targetId: String?
    let action: String?
    let reason: String?
    let expiresAt: Date?
}

struct AppNotification: Decodable, Hashable, Sendable, Identifiable {
    let id: String
    let userId: String
    let type: NotificationKind
    let payload: NotificationPayload
    var readAt: Date?
    let createdAt: Date
}
