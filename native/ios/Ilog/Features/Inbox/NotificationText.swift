import Foundation

/// 알림 종류를 사람의 말과 그림으로 바꾼다.
extension AppNotification {
    var message: String {
        switch type {
        case .newFollower: "새 팔로워가 생겼어요."
        case .newLike: "내 작품을 좋아하는 사람이 있어요."
        case .newComment: "내 작품에 새 댓글이 달렸어요."
        case .newEpisode: "팔로우한 크리에이터가 새 작품을 올렸어요."
        case .transcodeDone: "올린 영상의 변환이 끝났어요."
        case .transcodeFailed: "영상 변환에 실패했어요. 스튜디오에서 다시 시도해 주세요."
        case .publishFailed: "예약한 작품을 공개하지 못했어요. 스튜디오에서 확인해 주세요."
        case .moderation: moderationMessage
        case .subtitleDone: "한국어 자막이 완성됐어요."
        case .subtitleFailed: "자막을 만들지 못했어요. 스튜디오에서 다시 시도해 주세요."
        case .unknown: "새 소식이 있어요."
        }
    }

    private var moderationMessage: String {
        var text = switch payload.action {
        case "WARN_USER": "운영 정책에 따라 경고를 받았어요."
        case "HIDE_CONTENT": "운영 정책에 따라 콘텐츠가 숨겨졌어요."
        case "REMOVE_CONTENT": "운영 정책에 따라 콘텐츠가 삭제됐어요."
        case "SUSPEND_USER": "계정 이용이 정지됐어요."
        default: "콘텐츠 심사 결과가 도착했어요."
        }
        if let reason = payload.reason { text += " 사유: \(reason)" }
        if let date = payload.expiresAt { text += " \(date.formatted(.dateTime.month().day().locale(.korean)))까지 적용돼요." }
        return text
    }

    var symbol: String {
        switch type {
        case .newFollower: "person.badge.plus"
        case .newLike: "heart.fill"
        case .newComment: "bubble.left.fill"
        case .newEpisode: "play.rectangle.fill"
        case .transcodeDone: "checkmark.seal.fill"
        case .subtitleDone: "captions.bubble.fill"
        case .transcodeFailed, .publishFailed, .subtitleFailed: "exclamationmark.triangle.fill"
        case .moderation: "shield.fill"
        case .unknown: "bell.fill"
        }
    }

    var isProblem: Bool { [.transcodeFailed, .publishFailed, .subtitleFailed, .moderation].contains(type) }
    var isStudioWork: Bool { [.transcodeDone, .transcodeFailed, .publishFailed].contains(type) }
}
